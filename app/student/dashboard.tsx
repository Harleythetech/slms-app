import { ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '@/components/ui/Text';
import { Card } from '@/components/ui/card';
import { ErrorState, LoadingState } from '@/components/ui/QueryState';
import { useAuth } from '@/components/context/AuthContext';
import { getStudentDashboard } from '@/lib/api';
import {
  computeGwa,
  describeDueDate,
  formatDate,
  formatScore,
  isOverdue,
  scoreToGrade,
} from '@/lib/grade';
import { useAsync } from '@/hooks/useAsync';

function StatCard({ label, value, icon, accent = false }: {
  label: string;
  value: string;
  icon: keyof typeof Ionicons.glyphMap;
  accent?: boolean;
}) {
  return (
    <Card size="quarter" tone={accent ? 'accent' : 'default'}>
      <View style={{ minHeight: 80 }} className="flex-row items-center justify-between gap-3">
        <View>
          <Text variant="label" color="muted">{label}</Text>
          <Text variant="heading" weight="bold" className={accent ? 'text-blue-700 dark:text-blue-400' : ''}>
            {value}
          </Text>
        </View>
        <View
          style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}
          className={accent ? 'bg-blue-200 dark:bg-blue-800' : 'bg-slate-300 dark:bg-slate-700'}>
          <Ionicons name={icon} size={22} color={accent ? '#1d4ed8' : '#64748b'} />
        </View>
      </View>
    </Card>
  );
}

export default function Dashboard() {
  const { session } = useAuth();
  const studentId = session?.id ?? '';

  const { data, error, loading, reload } = useAsync(
    () => getStudentDashboard(studentId),
    [studentId]
  );

  if (!session) return null;
  if (loading) return <LoadingState label="Loading your dashboard…" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;

  const { enrollments, recentGrades, upcoming, announcements } = data;
  const subjects = enrollments
    .map((enrollment) => ({
      finalGrade: enrollment.final_grade,
      units: enrollment.sections?.courses.units ?? 0,
    }))
    .filter((subject) => subject.units > 0);

  const gwa = computeGwa(subjects);
  const totalUnits = subjects.reduce((sum, subject) => sum + subject.units, 0);
  const pendingTasks = upcoming.filter((assessment) => !assessment.submission).length;
  const firstSection = enrollments[0]?.sections ?? null;

  return (
    <ScrollView className="flex-1" contentContainerClassName="p-4 gap-4">

      {/* Student info banner */}
      <View className="flex-row flex-wrap">
        <Card size="full" tone="accent">
          <View className="flex-row items-center gap-4">
            <View className="h-14 w-14 items-center justify-center rounded-2xl bg-blue-200 dark:bg-blue-800">
              <Text variant="heading" weight="bold" className="text-blue-700 dark:text-blue-300">
                {session.initials}
              </Text>
            </View>
            <View className="flex-1 gap-0.5">
              <Text variant="subheading" weight="bold">{session.name}</Text>
              <Text variant="label" color="muted">
                {session.studentNo ?? '—'} · {session.program ?? 'Program not set'}
              </Text>
              <Text variant="caption" color="muted">
                {firstSection
                  ? `${firstSection.semester} · ${firstSection.academic_year}`
                  : `${session.yearLevel ?? '—'} · No active enrollment`}
              </Text>
            </View>
            <View className="items-end gap-0.5">
              <View className="rounded-full bg-green-100 px-3 py-1 dark:bg-green-900/40">
                <Text variant="caption" weight="semibold" className="text-green-700 dark:text-green-400">
                  Enrolled
                </Text>
              </View>
            </View>
          </View>
        </Card>
      </View>

      {/* Stat cards */}
      <View className="lg:hidden">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          snapToInterval={212}
          snapToAlignment="start"
          contentContainerStyle={{ paddingHorizontal: 4, gap: 12 }}>
          {[
            { label: 'GWA', value: gwa, icon: 'school-outline' as const },
            { label: 'Enrolled Units', value: String(totalUnits), icon: 'layers-outline' as const },
            { label: 'Pending Tasks', value: String(pendingTasks), icon: 'alert-circle-outline' as const },
            { label: 'Courses', value: String(enrollments.length), icon: 'book-outline' as const },
          ].map((item) => (
            <View key={item.label} style={{ width: 200 }}>
              <StatCard {...item} />
            </View>
          ))}
        </ScrollView>
      </View>
      <View className="hidden lg:flex lg:flex-row lg:flex-wrap lg:-m-1">
        <StatCard label="GWA" value={gwa} icon="school-outline" />
        <StatCard label="Enrolled Units" value={String(totalUnits)} icon="layers-outline" />
        <StatCard label="Pending Tasks" value={String(pendingTasks)} icon="alert-circle-outline" />
        <StatCard label="Courses" value={String(enrollments.length)} icon="book-outline" />
      </View>

      {/* Schedule + deadlines */}
      <View className="flex-row flex-wrap">
        <Card size="twoThirds">
          <View className="gap-4">
            <View className="flex-row items-center justify-between">
              <Text variant="subheading" weight="semibold">Class Schedule</Text>
              <Text variant="caption" color="accent">This Week</Text>
            </View>
            <View className="gap-2">
              {enrollments.length === 0 && (
                <Text variant="caption" color="muted">No enrolled classes yet.</Text>
              )}
              {enrollments.slice(0, 5).map((enrollment) => {
                const section = enrollment.sections;
                if (!section) return null;
                return (
                  <View
                    key={enrollment.id}
                    className="flex-row items-center gap-3 rounded-xl bg-slate-100 p-3 dark:bg-slate-800">
                    <View className="h-10 w-10 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-900/40">
                      <Text variant="caption" weight="bold" className="text-blue-700 dark:text-blue-400">
                        {section.courses.code.slice(0, 2)}
                      </Text>
                    </View>
                    <View className="flex-1 gap-0.5">
                      <Text variant="label" weight="semibold" numberOfLines={1}>{section.courses.title}</Text>
                      <Text variant="caption" color="muted">
                        {section.schedule ?? 'Schedule TBA'}
                      </Text>
                    </View>
                    <View className="items-end gap-0.5">
                      <View className="flex-row items-center gap-1">
                        <Ionicons name="location-outline" size={11} color="#94a3b8" />
                        <Text variant="caption" color="muted">{section.room ?? 'TBA'}</Text>
                      </View>
                      <Text variant="caption" color="muted">{section.code}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        </Card>

        <Card size="third">
          <View className="gap-4">
            <View className="flex-row items-center justify-between">
              <Text variant="subheading" weight="semibold">Deadlines</Text>
              <View className="rounded-full bg-red-100 px-2 py-0.5 dark:bg-red-900/40">
                <Text variant="caption" weight="bold" className="text-red-600 dark:text-red-400">
                  {pendingTasks} to do
                </Text>
              </View>
            </View>
            <View className="gap-2">
              {upcoming.length === 0 && (
                <Text variant="caption" color="muted">Nothing due right now.</Text>
              )}
              {upcoming.map((assessment) => {
                const courseCode = assessment.sections?.courses.code ?? '—';
                const dueLabel = describeDueDate(assessment.due_date);
                const overdue = !assessment.submission && isOverdue(assessment.due_date);
                return (
                  <View key={assessment.id} className="flex-row items-start gap-3">
                    <View className={`mt-0.5 h-2 w-2 rounded-full ${overdue ? 'bg-red-500' : 'bg-slate-300 dark:bg-slate-600'}`} />
                    <View className="flex-1 gap-0.5">
                      <Text variant="label" weight="medium" numberOfLines={1}>{assessment.title}</Text>
                      <Text variant="caption" color="muted">{courseCode}</Text>
                    </View>
                    <Text variant="caption" className={overdue ? 'text-red-500' : 'text-slate-400'}>
                      {assessment.submission ? 'Submitted' : dueLabel}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        </Card>
      </View>

      {/* Recent grades + announcements */}
      <View className="flex-row flex-wrap">
        <Card size="twoThirds">
          <View className="gap-4">
            <View className="flex-row items-center justify-between">
              <Text variant="subheading" weight="semibold">Recent Grades</Text>
            </View>
            <View className="gap-2">
              <View className="flex-row px-3">
                <Text variant="caption" color="muted" className="flex-1">Subject</Text>
                <Text variant="caption" color="muted" className="flex-1">Assessment</Text>
                <Text variant="caption" color="muted" className="w-16 text-right">Score</Text>
                <Text variant="caption" color="muted" className="w-12 text-right">Grade</Text>
              </View>
              {recentGrades.length === 0 && (
                <Text variant="caption" color="muted" className="px-3">No graded work yet.</Text>
              )}
              {recentGrades.map((submission) => {
                const assessment = submission.assessments;
                const code = assessment?.sections?.courses.code ?? '—';
                const grade =
                  submission.score === null
                    ? '—'
                    : scoreToGrade(submission.score, assessment?.max_score ?? 100);
                return (
                  <View
                    key={submission.id}
                    className="flex-row items-center rounded-xl bg-slate-100 px-3 py-3 dark:bg-slate-800">
                    <Text variant="label" weight="semibold" className="flex-1">{code}</Text>
                    <Text variant="label" color="muted" className="flex-1" numberOfLines={1}>
                      {assessment?.title ?? '—'}
                    </Text>
                    <Text variant="label" color="muted" className="w-16 text-right">
                      {formatScore(submission.score, assessment?.max_score ?? null)}
                    </Text>
                    <Text variant="label" weight="bold" className="w-12 text-right text-blue-700 dark:text-blue-400">
                      {grade}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        </Card>

        <Card size="third">
          <View className="gap-4">
            <View className="flex-row items-center justify-between">
              <Text variant="subheading" weight="semibold">Announcements</Text>
            </View>
            <View className="gap-3">
              {announcements.length === 0 && (
                <Text variant="caption" color="muted">No announcements yet.</Text>
              )}
              {announcements.map((item, index) => (
                <View
                  key={item.id}
                  className={`gap-1.5 ${index < announcements.length - 1 ? 'border-b border-slate-200 pb-3 dark:border-slate-700' : ''}`}>
                  <View className="flex-row items-center gap-2">
                    <View className="rounded-full bg-blue-100 px-2 py-0.5 dark:bg-blue-900/40">
                      <Text variant="caption" weight="semibold" className="text-blue-700 dark:text-blue-400">
                        {item.tag}
                      </Text>
                    </View>
                    <Text variant="caption" color="muted">
                      {formatDate(item.published_at ?? item.created_at)}
                    </Text>
                  </View>
                  <Text variant="label" weight="medium" numberOfLines={2}>{item.title}</Text>
                </View>
              ))}
            </View>
          </View>
        </Card>
      </View>

    </ScrollView>
  );
}
