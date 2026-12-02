import { ScrollView, View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { Text } from '@/components/ui/Text';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/QueryState';
import { getAssessmentDetail } from '@/lib/api';
import { formatScore, scoreToGrade, timeAgo, titleCase } from '@/lib/grade';
import { useAsync } from '@/hooks/useAsync';

export default function AssessmentSubmissions() {
  const { assessmentID } = useLocalSearchParams<{ assessmentID: string }>();
  const router = useRouter();
  const { data, error, loading, reload } = useAsync(
    () => getAssessmentDetail(assessmentID ?? ''),
    [assessmentID]
  );

  if (loading) return <LoadingState label="Loading submissions…" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;

  const { assessment, section, submissions, enrolledCount } = data;
  const graded = submissions.filter((submission) => submission.status === 'graded').length;
  const pending = submissions.length - graded;

  return (
    <ScrollView className="flex-1" contentContainerClassName="p-4 gap-4">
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
                  {section.courses.code} · {section.code} · {titleCase(assessment.type)}
                </Text>
                <Text variant="subheading" weight="bold">{assessment.title}</Text>
                <Text variant="caption" color="muted">
                  {section.courses.title} · {assessment.max_score} points
                </Text>
              </View>
            </View>

            <View className="flex-row justify-around">
              <View className="items-center gap-0.5">
                <Text variant="subheading" weight="bold" className="text-blue-700 dark:text-blue-400">{enrolledCount}</Text>
                <Text variant="caption" color="muted">Enrolled</Text>
              </View>
              <View className="items-center gap-0.5">
                <Text variant="subheading" weight="bold" className="text-blue-700 dark:text-blue-400">{submissions.length}</Text>
                <Text variant="caption" color="muted">Submitted</Text>
              </View>
              <View className="items-center gap-0.5">
                <Text variant="subheading" weight="bold" className="text-green-600 dark:text-green-400">{graded}</Text>
                <Text variant="caption" color="muted">Graded</Text>
              </View>
              <View className="items-center gap-0.5">
                <Text variant="subheading" weight="bold" className={pending > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-green-600 dark:text-green-400'}>{pending}</Text>
                <Text variant="caption" color="muted">Pending</Text>
              </View>
            </View>
          </View>
        </Card>
      </View>

      <View className="flex-row flex-wrap">
        <Card size="full">
          <View className="gap-4">
            <View className="flex-row items-center justify-between">
              <Text variant="subheading" weight="semibold">Submissions</Text>
              <Text variant="caption" color="muted">{submissions.length} of {enrolledCount} students</Text>
            </View>

            {submissions.length === 0 ? (
              <EmptyState
                title="No submissions yet"
                description="Students will appear here as they submit their work."
                icon="file-tray-outline"
              />
            ) : (
              <View className="gap-2">
                <View className="flex-row items-center px-1">
                  <View style={{ flex: 1.4 }}><Text variant="caption" color="muted">Student</Text></View>
                  <View style={{ width: 90 }}><Text variant="caption" color="muted">Submitted</Text></View>
                  <View style={{ width: 70 }} className="items-end"><Text variant="caption" color="muted">Score</Text></View>
                  <View style={{ width: 56 }} className="items-end"><Text variant="caption" color="muted">Grade</Text></View>
                  <View style={{ width: 84 }} className="items-end"><Text variant="caption" color="muted">Status</Text></View>
                </View>

                {submissions.map((submission) => {
                  const student = submission.profiles;
                  const grade =
                    submission.score === null
                      ? '—'
                      : scoreToGrade(submission.score, assessment.max_score);
                  return (
                    <Pressable
                      key={submission.id}
                      onPress={() => router.push(`/instructor/grading/${submission.id}` as any)}
                      className="flex-row items-center rounded-xl bg-slate-100 px-3 py-3 active:opacity-70 dark:bg-slate-800">
                      <View style={{ flex: 1.4 }} className="gap-0.5">
                        <Text variant="label" weight="medium" numberOfLines={1}>
                          {student?.full_name ?? 'Unknown student'}
                        </Text>
                        <Text variant="caption" color="muted">{student?.student_no ?? '—'}</Text>
                      </View>
                      <View style={{ width: 90 }}>
                        <Text variant="caption" color="muted">{timeAgo(submission.submitted_at)}</Text>
                      </View>
                      <View style={{ width: 70 }} className="items-end">
                        <Text variant="label" color="muted">
                          {formatScore(submission.score, assessment.max_score)}
                        </Text>
                      </View>
                      <View style={{ width: 56 }} className="items-end">
                        <Text variant="label" weight="bold" className="text-blue-700 dark:text-blue-400">
                          {grade}
                        </Text>
                      </View>
                      <View style={{ width: 84 }} className="items-end">
                        <View className={`rounded-full px-2 py-0.5 ${submission.status === 'graded' ? 'bg-green-100 dark:bg-green-900/40' : 'bg-amber-100 dark:bg-amber-900/40'}`}>
                          <Text variant="caption" weight="semibold" className={submission.status === 'graded' ? 'text-green-700 dark:text-green-400' : 'text-amber-700 dark:text-amber-400'}>
                            {submission.status === 'graded' ? 'Graded' : 'Pending'}
                          </Text>
                        </View>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        </Card>
      </View>
    </ScrollView>
  );
}
