import { ScrollView, View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { Text } from '@/components/ui/Text';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/QueryState';
import { useAuth } from '@/components/context/AuthContext';
import { getInstructorGradingOverview } from '@/lib/api';
import { isIncompleteGrade } from '@/lib/grade';
import { useAsync } from '@/hooks/useAsync';

export default function Sections() {
  const router = useRouter();
  const { session } = useAuth();
  const instructorId = session?.id ?? '';
  const { data, error, loading, reload } = useAsync(
    () => getInstructorGradingOverview(instructorId),
    [instructorId]
  );

  if (!session) return null;
  if (loading) return <LoadingState label="Loading your sections…" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const sections = data ?? [];
  const rows = sections.map((section) => {
    const submissions = section.assessments.flatMap((assessment) => assessment.submissions ?? []);
    const graded = submissions.filter((submission) => submission.status === 'graded').length;
    const grades = section.enrollments
      .map((enrollment) => enrollment.final_grade)
      .filter((grade): grade is string => !isIncompleteGrade(grade));
    const avgGrade = grades.length
      ? (grades.reduce((sum, grade) => sum + Number.parseFloat(grade), 0) / grades.length).toFixed(2)
      : '—';

    return {
      ...section,
      students: section.enrollments.length,
      pending: submissions.length - graded,
      graded,
      avgGrade,
    };
  });

  const totalStudents = rows.reduce((sum, section) => sum + section.students, 0);
  const totalPending = rows.reduce((sum, section) => sum + section.pending, 0);

  return (
    <ScrollView className="flex-1" contentContainerClassName="p-4 gap-4">
      <View className="flex-row flex-wrap">
        <Card size="full" tone="accent">
          <View className="gap-4 lg:flex-row lg:items-center lg:justify-between">
            <View className="items-center gap-0.5 lg:items-start">
              <Text variant="subheading" weight="bold">My Sections</Text>
              <Text variant="caption" color="muted">
                {sections[0]
                  ? `${sections[0].semester} · ${sections[0].academic_year}`
                  : 'No assigned sections'}
              </Text>
            </View>
            <View className="flex-row justify-center gap-8">
              <View className="items-center gap-0.5">
                <Text variant="heading" weight="bold" className="text-blue-700 dark:text-blue-400">
                  {sections.length}
                </Text>
                <Text variant="caption" color="muted">Sections</Text>
              </View>
              <View className="items-center gap-0.5">
                <Text variant="heading" weight="bold" className="text-blue-700 dark:text-blue-400">
                  {totalStudents}
                </Text>
                <Text variant="caption" color="muted">Students</Text>
              </View>
              <View className="items-center gap-0.5">
                <Text variant="heading" weight="bold" className={totalPending > 0 ? 'text-red-600 dark:text-red-400' : 'text-blue-700 dark:text-blue-400'}>
                  {totalPending}
                </Text>
                <Text variant="caption" color="muted">Pending</Text>
              </View>
            </View>
          </View>
        </Card>
      </View>

      {rows.length === 0 ? (
        <Card size="full">
          <EmptyState
            title="No sections assigned"
            description="An administrator has not assigned you to a section yet."
            icon="people-outline"
          />
        </Card>
      ) : (
        <View className="flex-row flex-wrap">
          {rows.map((section) => (
            <View key={section.id} className="w-full lg:w-1/2">
              <Pressable onPress={() => router.push(`/instructor/section/${section.code}` as any)}>
                <Card size="full">
                  <View className="gap-4">
                    <View className="flex-row items-start gap-3">
                      <View style={{ width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: section.courses.color + '22' }}>
                        <Text variant="label" weight="bold" style={{ color: section.courses.color }}>
                          {section.courses.code.slice(0, 2)}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }} className="gap-0.5">
                        <Text variant="caption" weight="semibold" color="muted">{section.courses.code} · {section.code}</Text>
                        <Text variant="subheading" weight="semibold" numberOfLines={1}>{section.courses.title}</Text>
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
                      <Ionicons name="chevron-forward" size={18} color="#94a3b8" />
                    </View>

                    <View className="h-px bg-slate-200 dark:bg-slate-700" />

                    <View className="flex-row justify-between">
                      <View className="items-center gap-0.5">
                        <Text variant="subheading" weight="bold">{section.students}</Text>
                        <Text variant="caption" color="muted">Students</Text>
                      </View>
                      <View className="items-center gap-0.5">
                        <Text variant="subheading" weight="bold">{section.graded}</Text>
                        <Text variant="caption" color="muted">Graded</Text>
                      </View>
                      <View className="items-center gap-0.5">
                        <Text variant="subheading" weight="bold" style={{ color: section.pending > 0 ? '#ef4444' : undefined }}>
                          {section.pending}
                        </Text>
                        <Text variant="caption" color="muted">Pending</Text>
                      </View>
                      <View className="items-center gap-0.5">
                        <Text variant="subheading" weight="bold" style={{ color: section.courses.color }}>
                          {section.avgGrade}
                        </Text>
                        <Text variant="caption" color="muted">Avg. Grade</Text>
                      </View>
                    </View>
                  </View>
                </Card>
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}
