import { ScrollView, View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { Text } from '@/components/ui/Text';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/QueryState';
import { useAuth } from '@/components/context/AuthContext';
import { getStudentEnrollments } from '@/lib/api';
import { isIncompleteGrade } from '@/lib/grade';
import { useAsync } from '@/hooks/useAsync';
import type { EnrollmentWithSection } from '@/lib/types';

function ProgressBar({ value }: { value: number }) {
  return (
    <View className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
      <View className="h-full rounded-full bg-blue-600" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </View>
  );
}

function CourseCard({ enrollment }: { enrollment: EnrollmentWithSection }) {
  const router = useRouter();
  const section = enrollment.sections;
  if (!section) return null;
  const course = section.courses;

  return (
    <Pressable onPress={() => router.push(`/student/courses/${course.code}` as any)}>
      <Card size="full">
        <View className="gap-4">
          <View className="flex-row items-start gap-3">
            <View
              style={{ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: course.color + '22' }}>
              <Text variant="label" weight="bold" style={{ color: course.color }}>
                {course.code.slice(0, 2)}
              </Text>
            </View>
            <View className="flex-1 gap-0.5">
              <Text variant="label" weight="semibold" color="muted">{course.code}</Text>
              <Text variant="subheading" weight="semibold" numberOfLines={1}>{course.title}</Text>
              <Text variant="caption" color="muted">
                {section.instructor?.full_name ?? 'Instructor TBA'}
              </Text>
            </View>
            <View className="items-end gap-1">
              <Text variant="subheading" weight="bold" style={{ color: course.color }}>
                {enrollment.final_grade ?? '—'}
              </Text>
              <Text variant="caption" color="muted">Current</Text>
            </View>
          </View>

          <View className="gap-1.5">
            <View className="flex-row items-center justify-between">
              <Text variant="caption" color="muted">Course Progress</Text>
              <Text variant="caption" weight="semibold" color="muted">{enrollment.progress}%</Text>
            </View>
            <ProgressBar value={enrollment.progress} />
          </View>

          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-4">
              <View className="flex-row items-center gap-1">
                <Ionicons name="time-outline" size={13} color="#94a3b8" />
                <Text variant="caption" color="muted">{section.schedule ?? 'TBA'}</Text>
              </View>
              <View className="flex-row items-center gap-1">
                <Ionicons name="location-outline" size={13} color="#94a3b8" />
                <Text variant="caption" color="muted">{section.room ?? 'TBA'}</Text>
              </View>
            </View>
            <View className="flex-row items-center gap-2">
              {!isIncompleteGrade(enrollment.final_grade) && enrollment.final_grade && (
                <View className="rounded-full bg-green-100 px-2 py-0.5 dark:bg-green-900/40">
                  <Text variant="caption" weight="semibold" className="text-green-700 dark:text-green-400">
                    Graded
                  </Text>
                </View>
              )}
              <Text variant="caption" color="muted">{course.units} units</Text>
            </View>
          </View>
        </View>
      </Card>
    </Pressable>
  );
}

export default function Courses() {
  const { session } = useAuth();
  const studentId = session?.id ?? '';
  const { data, error, loading, reload } = useAsync(
    () => getStudentEnrollments(studentId),
    [studentId]
  );

  if (!session) return null;
  if (loading) return <LoadingState label="Loading your courses…" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const enrollments = data ?? [];
  const totalUnits = enrollments.reduce(
    (sum, enrollment) => sum + (enrollment.sections?.courses.units ?? 0),
    0
  );

  return (
    <ScrollView className="flex-1" contentContainerClassName="p-4 gap-4">
      <View className="flex-row flex-wrap">
        <Card size="full" tone="accent">
          <View className="gap-4 lg:flex-row lg:items-center lg:justify-between">
            <View className="items-center gap-0.5 lg:items-start">
              <Text variant="subheading" weight="bold">Enrolled Courses</Text>
              <Text variant="caption" color="muted">
                {enrollments[0]?.sections
                  ? `${enrollments[0].sections.semester} · ${enrollments[0].sections.academic_year}`
                  : 'No active semester'}
              </Text>
            </View>
            <View className="flex-row justify-center gap-6 lg:gap-8">
              <View className="items-center gap-0.5">
                <Text variant="heading" weight="bold" className="text-blue-700 dark:text-blue-400">
                  {enrollments.length}
                </Text>
                <Text variant="caption" color="muted">Subjects</Text>
              </View>
              <View className="items-center gap-0.5">
                <Text variant="heading" weight="bold" className="text-blue-700 dark:text-blue-400">
                  {totalUnits}
                </Text>
                <Text variant="caption" color="muted">Units</Text>
              </View>
            </View>
          </View>
        </Card>
      </View>

      {enrollments.length === 0 ? (
        <Card size="full">
          <EmptyState
            title="No enrolled courses"
            description="Once the registrar enrolls you in sections they will appear here."
            icon="book-outline"
          />
        </Card>
      ) : (
        <View className="flex-row flex-wrap">
          {enrollments.map((enrollment) => (
            <View key={enrollment.id} className="w-full lg:w-1/2">
              <CourseCard enrollment={enrollment} />
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}
