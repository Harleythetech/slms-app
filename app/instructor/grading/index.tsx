import { useState } from 'react';
import { ScrollView, View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { Text } from '@/components/ui/Text';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/QueryState';
import { useAuth } from '@/components/context/AuthContext';
import { getInstructorGradingOverview } from '@/lib/api';
import { describeDueDate, titleCase } from '@/lib/grade';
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

export default function Grading() {
  const router = useRouter();
  const { session } = useAuth();
  const instructorId = session?.id ?? '';
  const { data, error, loading, reload } = useAsync(
    () => getInstructorGradingOverview(instructorId),
    [instructorId]
  );
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const toggle = (code: string) => setCollapsed((prev) => ({ ...prev, [code]: !prev[code] }));

  if (!session) return null;
  if (loading) return <LoadingState label="Loading grading queue…" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const sections = data ?? [];
  const allAssessmentRows = sections.flatMap((section) =>
    section.assessments.flatMap((assessment) => assessment.submissions ?? [])
  );
  const totalPending = allAssessmentRows.filter((submission) => submission.status !== 'graded').length;
  const totalGraded = allAssessmentRows.filter((submission) => submission.status === 'graded').length;
  const totalSubmitted = allAssessmentRows.length;
  const subjects = Array.from(new Set(sections.map((section) => section.courses.code)));

  return (
    <ScrollView className="flex-1" contentContainerClassName="p-4 gap-4">
      <View className="flex-row flex-wrap">
        <Card size="full" tone="accent">
          <View className="gap-4 lg:flex-row lg:items-center lg:justify-between">
            <View className="items-center gap-0.5 lg:items-start">
              <Text variant="subheading" weight="bold">Grading Overview</Text>
              <Text variant="caption" color="muted">
                {sections[0]
                  ? `All subjects · ${sections[0].semester} ${sections[0].academic_year}`
                  : 'No assigned sections'}
              </Text>
            </View>
            <View className="flex-row justify-center gap-8">
              <View className="items-center gap-0.5">
                <Text variant="heading" weight="bold" className="text-blue-700 dark:text-blue-400">{subjects.length}</Text>
                <Text variant="caption" color="muted">Subjects</Text>
              </View>
              <View className="items-center gap-0.5">
                <Text variant="heading" weight="bold" className="text-amber-600 dark:text-amber-400">{totalPending}</Text>
                <Text variant="caption" color="muted">Pending</Text>
              </View>
              <View className="items-center gap-0.5">
                <Text variant="heading" weight="bold" className="text-green-600 dark:text-green-400">{totalGraded}/{totalSubmitted}</Text>
                <Text variant="caption" color="muted">Graded</Text>
              </View>
            </View>
          </View>
        </Card>
      </View>

      {sections.length === 0 && (
        <Card size="full">
          <EmptyState
            title="Nothing to grade"
            description="You are not assigned to any section yet."
            icon="ribbon-outline"
          />
        </Card>
      )}

      {subjects.map((subjectCode) => {
        const subjectSections = sections.filter((section) => section.courses.code === subjectCode);
        const first = subjectSections[0];
        const subjectPending = subjectSections
          .flatMap((section) => section.assessments.flatMap((assessment) => assessment.submissions ?? []))
          .filter((submission) => submission.status !== 'graded').length;
        const isCollapsed = collapsed[subjectCode];

        return (
          <View key={subjectCode} className="gap-2">
            <Pressable onPress={() => toggle(subjectCode)} className="flex-row items-center gap-3 px-1">
              <View style={{ width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: first.courses.color + '22' }}>
                <Text variant="caption" weight="bold" style={{ color: first.courses.color }}>
                  {subjectCode.slice(0, 2)}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="subheading" weight="bold">{subjectCode}</Text>
                <Text variant="caption" color="muted">{first.courses.title}</Text>
              </View>
              {subjectPending > 0 && (
                <View className="rounded-full bg-amber-100 px-2.5 py-1 dark:bg-amber-900/40">
                  <Text variant="caption" weight="bold" className="text-amber-700 dark:text-amber-400">
                    {subjectPending} pending
                  </Text>
                </View>
              )}
              <Ionicons name={isCollapsed ? 'chevron-down' : 'chevron-up'} size={18} color="#64748b" />
            </Pressable>

            {!isCollapsed && (
              <View className="flex-row flex-wrap">
                {subjectSections.map((section) => {
                  const secPending = section.assessments
                    .flatMap((assessment) => assessment.submissions ?? [])
                    .filter((submission) => submission.status !== 'graded').length;

                  return (
                    <View key={section.id} className="w-full lg:w-1/2">
                      <Card size="full">
                        <View className="gap-3">
                          <View className="flex-row items-center justify-between">
                            <View className="flex-row items-center gap-2">
                              <Ionicons name="people-outline" size={16} color={first.courses.color} />
                              <Text variant="label" weight="bold" style={{ color: first.courses.color }}>
                                {section.code}
                              </Text>
                            </View>
                            {secPending > 0 ? (
                              <View className="rounded-full bg-amber-100 px-2 py-0.5 dark:bg-amber-900/40">
                                <Text variant="caption" weight="bold" className="text-amber-700 dark:text-amber-400">
                                  {secPending} to grade
                                </Text>
                              </View>
                            ) : (
                              <View className="rounded-full bg-green-100 px-2 py-0.5 dark:bg-green-900/40">
                                <Text variant="caption" weight="bold" className="text-green-700 dark:text-green-400">
                                  All graded
                                </Text>
                              </View>
                            )}
                          </View>

                          <View className="h-px bg-slate-200 dark:bg-slate-700" />

                          <View className="gap-2">
                            {section.assessments.length === 0 && (
                              <Text variant="caption" color="muted">No assessments in this section.</Text>
                            )}
                            {section.assessments.map((assessment) => {
                              const submissions = assessment.submissions ?? [];
                              const graded = submissions.filter((submission) => submission.status === 'graded').length;
                              const pending = submissions.length - graded;
                              return (
                                <Pressable
                                  key={assessment.id}
                                  onPress={() => router.push(`/instructor/grading/assessment/${assessment.id}` as any)}
                                  className="flex-row items-center gap-3 rounded-xl bg-slate-100 px-3 py-3 active:opacity-70 dark:bg-slate-800">
                                  <View style={{ flex: 1 }} className="gap-1">
                                    <Text variant="label" weight="medium" numberOfLines={1}>{assessment.title}</Text>
                                    <View className="flex-row items-center gap-2">
                                      <View className={`rounded-full px-2 py-0.5 ${TYPE_COLORS[assessment.type] ?? TYPE_COLORS.service}`}>
                                        <Text variant="caption" weight="semibold" className={TYPE_TEXT[assessment.type] ?? TYPE_TEXT.service}>
                                          {titleCase(assessment.type)}
                                        </Text>
                                      </View>
                                      <View className="flex-row items-center gap-1">
                                        <Ionicons name="calendar-outline" size={11} color="#94a3b8" />
                                        <Text variant="caption" color="muted">Due {describeDueDate(assessment.due_date)}</Text>
                                      </View>
                                    </View>
                                  </View>

                                  <View className="items-end gap-0.5">
                                    <Text variant="label" weight="semibold">{graded}/{submissions.length}</Text>
                                    <Text variant="caption" color="muted">graded</Text>
                                  </View>

                                  <View>
                                    {pending > 0 ? (
                                      <View className="rounded-full bg-amber-100 px-2 py-0.5 dark:bg-amber-900/40">
                                        <Text variant="caption" weight="bold" className="text-amber-700 dark:text-amber-400">
                                          {pending} left
                                        </Text>
                                      </View>
                                    ) : (
                                      <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}
                                        className="bg-green-100 dark:bg-green-900/40">
                                        <Ionicons name="checkmark" size={16} color="#16a34a" />
                                      </View>
                                    )}
                                  </View>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                      </Card>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        );
      })}
    </ScrollView>
  );
}
