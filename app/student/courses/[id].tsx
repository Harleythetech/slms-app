import { ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';

import { Text } from '@/components/ui/Text';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/QueryState';
import { useAuth } from '@/components/context/AuthContext';
import { getStudentCourseDetail } from '@/lib/api';
import {
  describeDueDate,
  formatScore,
  isOverdue,
  scoreToGrade,
  titleCase,
} from '@/lib/grade';
import { useAsync } from '@/hooks/useAsync';

export default function CourseDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const studentId = session?.id ?? '';
  const courseCode = id ?? '';

  const { data, error, loading, reload } = useAsync(
    () => getStudentCourseDetail(studentId, courseCode),
    [studentId, courseCode]
  );

  if (!session) return null;
  if (loading) return <LoadingState label="Loading course…" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;

  const { course, section, progress, finalGrade, assessments, submissions } = data;
  const byAssessment = new Map(submissions.map((submission) => [submission.assessment_id, submission]));

  return (
    <ScrollView className="flex-1" contentContainerClassName="p-4 gap-4">
      <View className="flex-row flex-wrap">
        <Card size="full" tone="accent">
          <View className="gap-4">
            <View className="flex-row items-start gap-3">
              <View
                style={{ width: 52, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: course.color + '22' }}>
                <Text variant="label" weight="bold" style={{ color: course.color }}>
                  {course.code.slice(0, 2)}
                </Text>
              </View>
              <View className="flex-1 gap-0.5">
                <Text variant="caption" color="muted">{course.code} · {course.units} units</Text>
                <Text variant="subheading" weight="bold">{course.title}</Text>
                <Text variant="caption" color="muted">
                  {section?.instructor?.full_name ?? 'Instructor TBA'}
                </Text>
              </View>
              <View className="items-end gap-1">
                <Text variant="heading" weight="bold" className="text-blue-700 dark:text-blue-400">
                  {finalGrade ?? '—'}
                </Text>
                <Text variant="caption" color="muted">Final grade</Text>
              </View>
            </View>

            <View className="flex-row flex-wrap gap-4">
              <View className="flex-row items-center gap-1">
                <Ionicons name="time-outline" size={13} color="#64748b" />
                <Text variant="caption" color="muted">{section?.schedule ?? 'Schedule TBA'}</Text>
              </View>
              <View className="flex-row items-center gap-1">
                <Ionicons name="location-outline" size={13} color="#64748b" />
                <Text variant="caption" color="muted">{section?.room ?? 'Room TBA'}</Text>
              </View>
              <View className="flex-row items-center gap-1">
                <Ionicons name="people-outline" size={13} color="#64748b" />
                <Text variant="caption" color="muted">{section?.code ?? 'Unassigned'}</Text>
              </View>
            </View>

            <View className="gap-1.5">
              <View className="flex-row items-center justify-between">
                <Text variant="caption" color="muted">Course progress</Text>
                <Text variant="caption" weight="semibold" color="muted">{progress}%</Text>
              </View>
              <View className="h-2 w-full overflow-hidden rounded-full bg-blue-200/60 dark:bg-blue-900/40">
                <View className="h-full rounded-full bg-blue-700" style={{ width: `${Math.min(100, progress)}%` }} />
              </View>
            </View>
          </View>
        </Card>
      </View>

      <View className="flex-row flex-wrap">
        <Card size="full">
          <View className="gap-4">
            <View className="flex-row items-center justify-between">
              <Text variant="subheading" weight="semibold">Assessments</Text>
              <Text variant="caption" color="muted">{assessments.length} total</Text>
            </View>

            {assessments.length === 0 ? (
              <EmptyState
                title="No assessments yet"
                description="Your instructor has not posted any work for this section."
                icon="clipboard-outline"
              />
            ) : (
              <View className="gap-2">
                <View className="flex-row items-center px-1">
                  <View style={{ flex: 1 }}><Text variant="caption" color="muted">Assessment</Text></View>
                  <View style={{ width: 72 }}><Text variant="caption" color="muted">Type</Text></View>
                  <View style={{ width: 72 }} className="items-end"><Text variant="caption" color="muted">Due</Text></View>
                  <View style={{ width: 64 }} className="items-end"><Text variant="caption" color="muted">Score</Text></View>
                  <View style={{ width: 56 }} className="items-end"><Text variant="caption" color="muted">Grade</Text></View>
                </View>

                {assessments.map((assessment) => {
                  const submission = byAssessment.get(assessment.id);
                  const overdue = !submission && isOverdue(assessment.due_date);
                  const grade =
                    submission?.score == null
                      ? submission
                        ? '—'
                        : 'Pending'
                      : scoreToGrade(submission.score, assessment.max_score);

                  return (
                    <View
                      key={assessment.id}
                      className="flex-row items-center rounded-xl bg-slate-100 px-3 py-3 dark:bg-slate-800">
                      <View style={{ flex: 1 }} className="gap-0.5">
                        <Text variant="label" weight="medium" numberOfLines={1}>{assessment.title}</Text>
                        {assessment.instructions ? (
                          <Text variant="caption" color="muted" numberOfLines={1}>
                            {assessment.instructions}
                          </Text>
                        ) : null}
                      </View>
                      <View style={{ width: 72 }}>
                        <View className="self-start rounded-full bg-blue-100 px-2 py-0.5 dark:bg-blue-900/40">
                          <Text variant="caption" weight="semibold" className="text-blue-700 dark:text-blue-400">
                            {titleCase(assessment.type)}
                          </Text>
                        </View>
                      </View>
                      <View style={{ width: 72 }} className="items-end">
                        <Text variant="caption" className={overdue ? 'text-red-500' : 'text-slate-400'}>
                          {describeDueDate(assessment.due_date)}
                        </Text>
                      </View>
                      <View style={{ width: 64 }} className="items-end">
                        <Text variant="label" color="muted">
                          {formatScore(submission?.score ?? null, assessment.max_score)}
                        </Text>
                      </View>
                      <View style={{ width: 56 }} className="items-end">
                        <Text
                          variant="label"
                          weight="bold"
                          className={
                            grade === 'Pending'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-blue-700 dark:text-blue-400'
                          }>
                          {grade}
                        </Text>
                      </View>
                    </View>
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
