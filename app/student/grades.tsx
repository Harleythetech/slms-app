import { ScrollView, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/QueryState';
import { useAuth } from '@/components/context/AuthContext';
import { getStudentGrades } from '@/lib/api';
import {
  computeGwa,
  formatScore,
  isIncompleteGrade,
  isPassingGrade,
  scoreToGrade,
  titleCase,
} from '@/lib/grade';
import { useAsync } from '@/hooks/useAsync';
import type { EnrollmentWithSection, Submission } from '@/lib/types';

const TYPE_COLORS: Record<string, string> = {
  quiz: 'bg-blue-100 dark:bg-blue-900/40',
  lab: 'bg-violet-100 dark:bg-violet-900/40',
  exam: 'bg-red-100 dark:bg-red-900/40',
  activity: 'bg-amber-100 dark:bg-amber-900/40',
  recitation: 'bg-cyan-100 dark:bg-cyan-900/40',
  performance: 'bg-emerald-100 dark:bg-emerald-900/40',
  service: 'bg-slate-100 dark:bg-slate-800',
};

const TYPE_TEXT: Record<string, string> = {
  quiz: 'text-blue-700 dark:text-blue-400',
  lab: 'text-violet-700 dark:text-violet-400',
  exam: 'text-red-600 dark:text-red-400',
  activity: 'text-amber-700 dark:text-amber-400',
  recitation: 'text-cyan-700 dark:text-cyan-400',
  performance: 'text-emerald-700 dark:text-emerald-400',
  service: 'text-slate-500 dark:text-slate-400',
};

function GradeChip({ grade, passing }: { grade: string; passing: boolean }) {
  if (grade === '—') return <Text variant="label" color="muted">—</Text>;
  return (
    <View className={`rounded-full px-2.5 py-0.5 ${passing ? 'bg-green-100 dark:bg-green-900/40' : 'bg-red-100 dark:bg-red-900/40'}`}>
      <Text variant="caption" weight="bold" className={passing ? 'text-green-700 dark:text-green-400' : 'text-red-600 dark:text-red-400'}>
        {grade}
      </Text>
    </View>
  );
}

function SubjectCard({
  enrollment,
  assessments,
  submissions,
}: {
  enrollment: EnrollmentWithSection;
  assessments: Array<{ id: string; title: string; type: string; max_score: number }>;
  submissions: Submission[];
}) {
  const section = enrollment.sections;
  if (!section) return null;
  const course = section.courses;
  const finalGrade = enrollment.final_grade;
  const incomplete = isIncompleteGrade(finalGrade);
  const passing = !incomplete && isPassingGrade(finalGrade);
  const byAssessment = new Map(submissions.map((submission) => [submission.assessment_id, submission]));

  return (
    <Card size="full">
      <View className="gap-4">
        <View className="flex-row items-start gap-3">
          <View
            style={{ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: course.color + '22' }}>
            <Text variant="label" weight="bold" style={{ color: course.color }}>
              {course.code.slice(0, 2)}
            </Text>
          </View>
          <View style={{ flex: 1 }} className="gap-0.5">
            <Text variant="label" weight="semibold" color="muted">{course.code} · {course.units} units</Text>
            <Text variant="subheading" weight="semibold">{course.title}</Text>
            <Text variant="caption" color="muted">{section.instructor?.full_name ?? 'Instructor TBA'}</Text>
          </View>
          <View className="items-end gap-1">
            <Text variant="heading" weight="bold" style={{ color: passing ? '#16a34a' : incomplete ? '#d97706' : '#dc2626' }}>
              {finalGrade ?? '—'}
            </Text>
            <View className={`rounded-full px-2 py-0.5 ${passing ? 'bg-green-100 dark:bg-green-900/40' : 'bg-amber-100 dark:bg-amber-900/40'}`}>
              <Text variant="caption" weight="semibold" className={passing ? 'text-green-700 dark:text-green-400' : 'text-amber-700 dark:text-amber-400'}>
                {incomplete ? 'Incomplete' : passing ? 'Passing' : 'Failed'}
              </Text>
            </View>
          </View>
        </View>

        <View className="h-px bg-slate-200 dark:bg-slate-700" />

        <View className="gap-2">
          <View className="flex-row items-center px-1">
            <View style={{ flex: 1 }}><Text variant="caption" color="muted">Assessment</Text></View>
            <View style={{ width: 72 }} className="items-center"><Text variant="caption" color="muted">Type</Text></View>
            <View style={{ width: 56 }} className="items-end"><Text variant="caption" color="muted">Score</Text></View>
            <View style={{ width: 48 }} className="items-end"><Text variant="caption" color="muted">Grade</Text></View>
          </View>

          {assessments.length === 0 && (
            <Text variant="caption" color="muted" className="px-1">No assessments posted.</Text>
          )}

          {assessments.map((assessment) => {
            const submission = byAssessment.get(assessment.id);
            const graded = submission?.score != null;
            const grade = graded ? scoreToGrade(submission.score as number, assessment.max_score) : '—';
            return (
              <View
                key={assessment.id}
                className="flex-row items-center rounded-xl bg-slate-100 px-3 py-2.5 dark:bg-slate-800">
                <View style={{ flex: 1 }}>
                  <Text variant="label" weight="medium" numberOfLines={1}>{assessment.title}</Text>
                </View>
                <View style={{ width: 72 }} className="items-center">
                  <View className={`rounded-full px-2 py-0.5 ${TYPE_COLORS[assessment.type] ?? TYPE_COLORS.service}`}>
                    <Text variant="caption" weight="semibold" className={TYPE_TEXT[assessment.type] ?? TYPE_TEXT.service} numberOfLines={1}>
                      {titleCase(assessment.type)}
                    </Text>
                  </View>
                </View>
                <View style={{ width: 56 }} className="items-end">
                  <Text variant="label" color="muted">
                    {formatScore(submission?.score ?? null, assessment.max_score)}
                  </Text>
                </View>
                <View style={{ width: 48 }} className="items-end">
                  <GradeChip grade={grade} passing={grade !== '—' && isPassingGrade(grade)} />
                </View>
              </View>
            );
          })}
        </View>
      </View>
    </Card>
  );
}

export default function Grades() {
  const { session } = useAuth();
  const studentId = session?.id ?? '';
  const { data, error, loading, reload } = useAsync(
    () => getStudentGrades(studentId),
    [studentId]
  );

  if (!session) return null;
  if (loading) return <LoadingState label="Loading your grades…" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const enrollments = data?.enrollments ?? [];
  const submissions = data?.submissions ?? [];
  const assessments = data?.assessments ?? [];

  const gwa = computeGwa(
    enrollments.map((enrollment) => ({
      finalGrade: enrollment.final_grade,
      units: enrollment.sections?.courses.units ?? 0,
    }))
  );
  const passingCount = enrollments.filter(
    (enrollment) => !isIncompleteGrade(enrollment.final_grade) && isPassingGrade(enrollment.final_grade)
  ).length;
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
              <Text variant="subheading" weight="bold">Academic Standing</Text>
              <Text variant="caption" color="muted">
                {enrollments[0]?.sections
                  ? `${enrollments[0].sections.semester} · ${enrollments[0].sections.academic_year}`
                  : 'No active semester'}
              </Text>
            </View>
            <View className="flex-row justify-between gap-6 lg:gap-8">
              <View className="items-center gap-0.5">
                <Text variant="heading" weight="bold" className="text-blue-700 dark:text-blue-400">{gwa}</Text>
                <Text variant="caption" color="muted">GWA</Text>
              </View>
              <View className="items-center gap-0.5">
                <Text variant="heading" weight="bold" className="text-blue-700 dark:text-blue-400">
                  {passingCount}/{enrollments.length}
                </Text>
                <Text variant="caption" color="muted">Passing</Text>
              </View>
              <View className="items-center gap-0.5">
                <Text variant="heading" weight="bold" className="text-blue-700 dark:text-blue-400">{totalUnits}</Text>
                <Text variant="caption" color="muted">Units</Text>
              </View>
            </View>
          </View>
        </Card>
      </View>

      <View className="flex-row flex-wrap gap-2 px-1">
        {Object.entries(TYPE_TEXT).map(([type, textClass]) => (
          <View key={type} className={`flex-row items-center gap-1 rounded-full px-2.5 py-1 ${TYPE_COLORS[type]}`}>
            <Text variant="caption" weight="semibold" className={textClass}>{titleCase(type)}</Text>
          </View>
        ))}
      </View>

      {enrollments.length === 0 ? (
        <Card size="full">
          <EmptyState
            title="No grades yet"
            description="Grades appear once you are enrolled and your instructor posts results."
            icon="ribbon-outline"
          />
        </Card>
      ) : (
        <View className="flex-row flex-wrap">
          {enrollments.map((enrollment) => (
            <View key={enrollment.id} className="w-full lg:w-1/2">
              <SubjectCard
                enrollment={enrollment}
                assessments={assessments.filter(
                  (assessment) => assessment.section_id === enrollment.section_id
                )}
                submissions={submissions}
              />
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}
