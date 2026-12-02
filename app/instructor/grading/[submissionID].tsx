import { useEffect, useState } from 'react';
import { ScrollView, View, Pressable, TextInput, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { Text } from '@/components/ui/Text';
import { Card } from '@/components/ui/card';
import { ErrorState, LoadingState } from '@/components/ui/QueryState';
import { useAuth } from '@/components/context/AuthContext';
import { getSubmissionDetail, gradeSubmission } from '@/lib/api';
import { formatDate, scoreToGrade, timeAgo } from '@/lib/grade';
import { useAsync } from '@/hooks/useAsync';

const FILE_ICON = (name?: string | null): keyof typeof Ionicons.glyphMap => {
  const ext = name?.split('.').pop()?.toLowerCase();
  if (ext === 'zip' || ext === 'rar' || ext === '7z') return 'archive-outline';
  if (ext === 'pdf') return 'document-text-outline';
  if (ext === 'png' || ext === 'jpg' || ext === 'jpeg') return 'image-outline';
  return 'document-outline';
};

export default function GradingDetail() {
  const { submissionID } = useLocalSearchParams<{ submissionID: string }>();
  const router = useRouter();
  const { session } = useAuth();
  const { data, error, loading, reload } = useAsync(
    () => getSubmissionDetail(submissionID ?? ''),
    [submissionID]
  );

  const [scores, setScores] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    if (!data) return;
    setFeedback(data.submission.feedback ?? '');
    const rubric = data.assessment.rubric ?? [];
    setScores(
      Object.fromEntries(
        rubric.map((item) => [
          item.criterion,
          data.submission.score === null
            ? ''
            : String(
                Math.round(
                  (data.submission.score / Math.max(1, data.assessment.max_score)) *
                    item.maxPoints *
                    10
                ) / 10
              ),
        ])
      )
    );
  }, [data]);

  if (loading) return <LoadingState label="Loading submission…" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;

  const { submission, assessment, section, student } = data;
  const rubric = assessment.rubric ?? [];
  const files = submission.file_name
    ? [{ name: submission.file_name, url: submission.file_url }]
    : [];
  const graded = submission.status === 'graded';

  // With a rubric, the total is the sum of criteria. Without one, the instructor
  // types the raw score directly into the single synthetic criterion.
  const rubricTotal = rubric.reduce(
    (sum, item) => sum + Math.min(Number.parseFloat(scores[item.criterion] ?? '0') || 0, item.maxPoints),
    0
  );
  const totalScore = rubric.length > 0 ? rubricTotal : Number.parseFloat(scores.__score ?? '') || 0;
  const allFilled =
    rubric.length > 0
      ? rubric.every((item) => (scores[item.criterion] ?? '').trim() !== '')
      : (scores.__score ?? '').trim() !== '';

  async function handleSubmit() {
    if (!session) return;
    setSaveError('');
    setSaving(true);
    try {
      await gradeSubmission({
        submissionId: submission.id,
        score: totalScore,
        feedback,
        gradedBy: session.id,
      });
      router.replace(`/instructor/grading/assessment/${assessment.id}` as any);
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : 'Could not save the grade');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView className="flex-1" contentContainerClassName="p-4 gap-4">
      {/* Header */}
      <View className="flex-row flex-wrap">
        <Card size="full" tone="accent">
          <View className="gap-3">
            <View className="flex-row items-start gap-3">
              <Pressable
                onPress={() => router.back()}
                style={{ width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}
                className="bg-blue-200 dark:bg-blue-800">
                <Ionicons name="arrow-back" size={18} color="#1d4ed8" />
              </Pressable>
              <View style={{ flex: 1 }} className="gap-0.5">
                <Text variant="caption" color="muted">
                  {section.courses.code} · {section.code}
                </Text>
                <Text variant="subheading" weight="bold">{assessment.title}</Text>
                <Text variant="caption" color="muted">
                  {section.courses.title} · {assessment.max_score} points
                </Text>
              </View>
              <View
                className={`rounded-full px-3 py-1 ${
                  graded ? 'bg-green-100 dark:bg-green-900/40' : 'bg-amber-100 dark:bg-amber-900/40'
                }`}>
                <Text
                  variant="caption"
                  weight="semibold"
                  className={graded ? 'text-green-700 dark:text-green-400' : 'text-amber-700 dark:text-amber-400'}>
                  {graded ? 'Graded' : 'Pending'}
                </Text>
              </View>
            </View>

            <View className="flex-row items-center gap-3 rounded-xl bg-blue-100 p-3 dark:bg-blue-900/30">
              <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }}
                className="bg-blue-200 dark:bg-blue-800">
                <Text variant="caption" weight="bold" className="text-blue-700 dark:text-blue-300">
                  {student.initials || student.full_name.slice(0, 2).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="label" weight="semibold">{student.full_name}</Text>
                <Text variant="caption" color="muted">
                  {student.student_no ?? '—'} · {student.section ?? section.code}
                </Text>
              </View>
              <View className="items-end gap-0.5">
                <Text variant="caption" color="muted">Submitted</Text>
                <Text variant="caption" weight="medium">{timeAgo(submission.submitted_at)}</Text>
              </View>
            </View>
          </View>
        </Card>
      </View>

      <View className="flex-row flex-wrap">
        {/* Left — submission details */}
        <View className="w-full lg:w-1/2">
          <Card size="full">
            <View className="gap-3">
              <View className="flex-row items-center gap-2">
                <Ionicons name="document-text-outline" size={18} color="#1d4ed8" />
                <Text variant="subheading" weight="semibold">Instructions</Text>
              </View>
              <View className="h-px bg-slate-200 dark:bg-slate-700" />
              <Text variant="body" color="muted">
                {assessment.instructions ?? 'No instructions were attached to this task.'}
              </Text>
              {assessment.due_date && (
                <Text variant="caption" color="muted">Due {formatDate(assessment.due_date)}</Text>
              )}
            </View>
          </Card>

          <Card size="full">
            <View className="gap-3">
              <View className="flex-row items-center gap-2">
                <Ionicons name="attach-outline" size={18} color="#1d4ed8" />
                <Text variant="subheading" weight="semibold">Submitted Work</Text>
              </View>
              <View className="h-px bg-slate-200 dark:bg-slate-700" />
              {files.length === 0 ? (
                <Text variant="caption" color="muted">
                  This submission has no attached file. Check the student&apos;s note below.
                </Text>
              ) : (
                <View className="gap-2">
                  {files.map((file) => (
                    <View
                      key={file.name}
                      className="flex-row items-center gap-3 rounded-xl bg-slate-100 px-4 py-3 dark:bg-slate-800">
                      <Ionicons name={FILE_ICON(file.name)} size={22} color="#64748b" />
                      <View style={{ flex: 1 }}>
                        <Text variant="label" weight="medium" numberOfLines={1}>{file.name}</Text>
                        <Text variant="caption" color="muted">
                          {file.url ?? 'No download link'}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </Card>
        </View>

        {/* Right — rubric + scoring */}
        <View className="w-full lg:w-1/2">
          <Card size="full">
            <View className="gap-4">
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-2">
                  <Ionicons name="ribbon-outline" size={18} color="#1d4ed8" />
                  <Text variant="subheading" weight="semibold">Rubric &amp; Scoring</Text>
                </View>
                <View className="items-end">
                  <Text variant="heading" weight="bold" className="text-blue-700 dark:text-blue-400">
                    {totalScore}/{assessment.max_score}
                  </Text>
                  <Text variant="caption" color="muted">
                    {scoreToGrade(totalScore, assessment.max_score)}
                  </Text>
                </View>
              </View>
              <View className="h-px bg-slate-200 dark:bg-slate-700" />

              <View className="gap-3">
                {(rubric.length > 0 ? rubric : [{ criterion: 'Score', maxPoints: assessment.max_score, description: 'Enter the total score for this submission.' }]).map(
                  (item) => {
                    const key = rubric.length > 0 ? item.criterion : '__score';
                    return (
                      <View key={key} className="gap-1.5 rounded-xl bg-slate-100 p-3 dark:bg-slate-800">
                        <View className="flex-row items-start justify-between gap-3">
                          <View style={{ flex: 1 }}>
                            <Text variant="label" weight="semibold">{item.criterion}</Text>
                            <Text variant="caption" color="muted">{item.description}</Text>
                          </View>
                          <View className="flex-row items-center gap-1">
                            <TextInput
                              value={scores[key] ?? ''}
                              onChangeText={(value) =>
                                setScores((prev) => ({ ...prev, [key]: value.replace(/[^0-9.]/g, '') }))
                              }
                              keyboardType="decimal-pad"
                              maxLength={5}
                              placeholder="0"
                              placeholderTextColor="#94a3b8"
                              style={{
                                width: 56,
                                height: 36,
                                borderRadius: 8,
                                borderWidth: 1,
                                borderColor: '#334155',
                                backgroundColor: '#1e293b',
                                color: '#f1f5f9',
                                textAlign: 'center',
                                fontFamily: 'GoogleSansFlex_9pt-Bold',
                                fontSize: 15,
                              }}
                            />
                            <Text variant="label" color="muted">/{item.maxPoints}</Text>
                          </View>
                        </View>
                      </View>
                    );
                  }
                )}
              </View>

              <View className="gap-1.5">
                <Text variant="label" weight="semibold">Feedback</Text>
                <TextInput
                  value={feedback}
                  onChangeText={setFeedback}
                  placeholder="Write feedback for the student (optional)…"
                  placeholderTextColor="#475569"
                  multiline
                  numberOfLines={4}
                  style={{
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: '#334155',
                    backgroundColor: '#1e293b',
                    color: '#f1f5f9',
                    padding: 12,
                    fontFamily: 'GoogleSansFlex_9pt-Regular',
                    fontSize: 13,
                    minHeight: 96,
                    textAlignVertical: 'top',
                  }}
                />
              </View>

              {saveError ? (
                <View className="flex-row items-center gap-2 rounded-xl bg-red-50 px-4 py-3 dark:bg-red-900/20">
                  <Ionicons name="alert-circle-outline" size={16} color="#ef4444" />
                  <Text className="flex-1 text-sm text-red-600 dark:text-red-400">{saveError}</Text>
                </View>
              ) : null}

              <Pressable
                onPress={handleSubmit}
                disabled={!allFilled || saving}
                className={`w-full rounded-xl p-4 ${
                  allFilled && !saving ? 'bg-blue-700 active:bg-blue-800' : 'bg-slate-200 dark:bg-slate-700'
                }`}>
                {saving ? (
                  <View className="flex-row items-center justify-center gap-2">
                    <ActivityIndicator size="small" color="#fff" />
                    <Text variant="label" weight="bold" className="text-white">Saving…</Text>
                  </View>
                ) : (
                  <Text
                    variant="label"
                    weight="bold"
                    className={allFilled ? 'text-center text-white' : 'text-center text-slate-400 dark:text-slate-500'}>
                    {graded ? 'Update Grade' : 'Submit Grade'}
                  </Text>
                )}
              </Pressable>
            </View>
          </Card>
        </View>
      </View>
    </ScrollView>
  );
}
