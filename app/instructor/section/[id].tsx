import { ScrollView, View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { Text } from '@/components/ui/Text';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/QueryState';
import { useAuth } from '@/components/context/AuthContext';
import { getInstructorSectionDetail } from '@/lib/api';
import { describeDueDate, isIncompleteGrade, isPassingGrade, titleCase } from '@/lib/grade';
import { useAsync } from '@/hooks/useAsync';

const TYPE_COLORS: Record<string, string> = {
  lab: 'bg-violet-100 dark:bg-violet-900/40',
  quiz: 'bg-blue-100 dark:bg-blue-900/40',
  exam: 'bg-red-100 dark:bg-red-900/40',
  activity: 'bg-amber-100 dark:bg-amber-900/40',
  recitation: 'bg-cyan-100 dark:bg-cyan-900/40',
  performance: 'bg-emerald-100 dark:bg-emerald-900/40',
  service: 'bg-slate-100 dark:bg-slate-800',
};

const TYPE_TEXT: Record<string, string> = {
  lab: 'text-violet-700 dark:text-violet-400',
  quiz: 'text-blue-700 dark:text-blue-400',
  exam: 'text-red-600 dark:text-red-400',
  activity: 'text-amber-700 dark:text-amber-400',
  recitation: 'text-cyan-700 dark:text-cyan-400',
  performance: 'text-emerald-700 dark:text-emerald-400',
  service: 'text-slate-500 dark:text-slate-400',
};

export default function SectionDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const router = useRouter();
  const instructorId = session?.id ?? '';
  const sectionCode = id ?? '';

  const { data, error, loading, reload } = useAsync(
    () => getInstructorSectionDetail(instructorId, sectionCode),
    [instructorId, sectionCode]
  );

  if (!session) return null;
  if (loading) return <LoadingState label="Loading section…" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;

  const { section, roster, assessments } = data;
  const grades = roster
    .map((row) => row.enrollment.final_grade)
    .filter((grade): grade is string => !isIncompleteGrade(grade));
  const avgGrade = grades.length
    ? (grades.reduce((sum, grade) => sum + Number.parseFloat(grade), 0) / grades.length).toFixed(2)
    : '—';
  const passing = roster.filter((row) => isPassingGrade(row.enrollment.final_grade)).length;
  const incomplete = roster.filter((row) => isIncompleteGrade(row.enrollment.final_grade)).length;
  const needsGrading = assessments.filter((assessment) => assessment.submissionCount > assessment.gradedCount).length;

  return (
    <ScrollView className="flex-1" contentContainerClassName="p-4 gap-4">
      <View className="flex-row flex-wrap">
        <Card size="full" tone="accent">
          <View className="gap-4">
            <View className="flex-row items-start gap-3">
              <Pressable
                onPress={() => router.push('/instructor/section' as any)}
                style={{ width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}
                className="bg-blue-200 dark:bg-blue-800">
                <Ionicons name="arrow-back" size={18} color="#1d4ed8" />
              </Pressable>
              <View style={{ flex: 1 }} className="gap-0.5">
                <Text variant="caption" color="muted">{section.courses.code} · {section.code}</Text>
                <Text variant="subheading" weight="bold">{section.courses.title}</Text>
                <View className="flex-row flex-wrap items-center gap-3">
                  <View className="flex-row items-center gap-1">
                    <Ionicons name="time-outline" size={12} color="#94a3b8" />
                    <Text variant="caption" color="muted">{section.schedule ?? 'TBA'}</Text>
                  </View>
                  <View className="flex-row items-center gap-1">
                    <Ionicons name="location-outline" size={12} color="#94a3b8" />
                    <Text variant="caption" color="muted">{section.room ?? 'TBA'}</Text>
                  </View>
                </View>
              </View>
            </View>

            <View className="flex-row justify-around">
              {[
                { label: 'Students', value: String(roster.length) },
                { label: 'Avg. Grade', value: avgGrade },
                { label: 'Passing', value: String(passing) },
                { label: 'Incomplete', value: String(incomplete) },
              ].map(({ label, value }) => (
                <View key={label} className="items-center gap-0.5">
                  <Text variant="subheading" weight="bold" className="text-blue-700 dark:text-blue-400">{value}</Text>
                  <Text variant="caption" color="muted">{label}</Text>
                </View>
              ))}
            </View>
          </View>
        </Card>
      </View>

      <View className="flex-row flex-wrap">
        <Card size="twoThirds">
          <View className="gap-4">
            <View className="flex-row items-center justify-between">
              <Text variant="subheading" weight="semibold">Assignments</Text>
              <View className="rounded-full bg-amber-100 px-2 py-0.5 dark:bg-amber-900/40">
                <Text variant="caption" weight="bold" className="text-amber-700 dark:text-amber-400">
                  {needsGrading} need grading
                </Text>
              </View>
            </View>

            {assessments.length === 0 ? (
              <EmptyState title="No assessments" description="Create assessments from the grading screen." icon="clipboard-outline" />
            ) : (
              <>
                <View className="flex-row items-center px-1">
                  <View style={{ flex: 1 }}><Text variant="caption" color="muted">Title</Text></View>
                  <View style={{ width: 64 }} className="items-center"><Text variant="caption" color="muted">Type</Text></View>
                  <View style={{ width: 64 }} className="items-end"><Text variant="caption" color="muted">Due</Text></View>
                  <View style={{ width: 72 }} className="items-end"><Text variant="caption" color="muted">Submitted</Text></View>
                  <View style={{ width: 60 }} className="items-end"><Text variant="caption" color="muted">Graded</Text></View>
                </View>

                <View className="gap-2">
                  {assessments.map((assessment) => {
                    const needs = assessment.gradedCount < assessment.submissionCount;
                    return (
                      <Pressable
                        key={assessment.id}
                        onPress={() => router.push(`/instructor/grading/assessment/${assessment.id}` as any)}
                        className="flex-row items-center rounded-xl bg-slate-100 px-3 py-2.5 active:opacity-70 dark:bg-slate-800">
                        <View style={{ flex: 1 }}>
                          <Text variant="label" weight="medium" numberOfLines={1}>{assessment.title}</Text>
                        </View>
                        <View style={{ width: 64 }} className="items-center">
                          <View className={`rounded-full px-2 py-0.5 ${TYPE_COLORS[assessment.type] ?? TYPE_COLORS.service}`}>
                            <Text variant="caption" weight="semibold" className={TYPE_TEXT[assessment.type] ?? TYPE_TEXT.service}>
                              {titleCase(assessment.type)}
                            </Text>
                          </View>
                        </View>
                        <View style={{ width: 64 }} className="items-end">
                          <Text variant="caption" color="muted">{describeDueDate(assessment.due_date)}</Text>
                        </View>
                        <View style={{ width: 72 }} className="items-end">
                          <Text variant="label" color="muted">{assessment.submissionCount}/{roster.length}</Text>
                        </View>
                        <View style={{ width: 60 }} className="items-end">
                          {needs ? (
                            <View className="rounded-full bg-amber-100 px-2 py-0.5 dark:bg-amber-900/40">
                              <Text variant="caption" weight="bold" className="text-amber-700 dark:text-amber-400">
                                {assessment.submissionCount - assessment.gradedCount} left
                              </Text>
                            </View>
                          ) : (
                            <View className="rounded-full bg-green-100 px-2 py-0.5 dark:bg-green-900/40">
                              <Text variant="caption" weight="bold" className="text-green-700 dark:text-green-400">Done</Text>
                            </View>
                          )}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}
          </View>
        </Card>

        <Card size="third">
          <View className="gap-4">
            <View className="flex-row items-center justify-between">
              <Text variant="subheading" weight="semibold">Roster</Text>
              <Text variant="caption" color="muted">{roster.length} students</Text>
            </View>
            {roster.length === 0 ? (
              <EmptyState title="No students enrolled" icon="people-outline" />
            ) : (
              <View className="gap-2">
                {roster.map((row, index) => {
                  const student = row.student;
                  const grade = row.enrollment.final_grade;
                  return (
                    <View
                      key={row.enrollment.id}
                      className={`flex-row items-center gap-3 ${index < roster.length - 1 ? 'border-b border-slate-200 pb-2 dark:border-slate-700' : ''}`}>
                      <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }}
                        className="bg-slate-200 dark:bg-slate-700">
                        <Text variant="caption" weight="bold" color="muted">
                          {student?.initials || (student?.full_name ?? '?').slice(0, 2).toUpperCase()}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }} className="gap-0.5">
                        <Text variant="label" weight="medium" numberOfLines={1}>{student?.full_name ?? 'Unknown student'}</Text>
                        <Text variant="caption" color="muted">
                          {student?.student_no ?? '—'} · {row.enrollment.progress}% complete
                        </Text>
                      </View>
                      <Text variant="label" weight="bold" style={{ color: isPassingGrade(grade) ? '#16a34a' : '#d97706' }}>
                        {grade ?? '—'}
                      </Text>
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
