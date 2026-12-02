import { ScrollView, View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { Text } from '@/components/ui/Text';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/QueryState';
import { useAuth } from '@/components/context/AuthContext';
import { getInstructorDashboard } from '@/lib/api';
import { formatDate, timeAgo } from '@/lib/grade';
import { useAsync } from '@/hooks/useAsync';

function StatCard({ label, value, icon, accent = false }: {
  label: string; value: string;
  icon: keyof typeof Ionicons.glyphMap; accent?: boolean;
}) {
  return (
    <Card size="quarter" tone={accent ? 'accent' : 'default'}>
      <View style={{ minHeight: 80 }} className="flex-row items-center justify-between gap-3">
        <View className="gap-0.5">
          <Text variant="label" color="muted">{label}</Text>
          <Text variant="heading" weight="bold" className={accent ? 'text-blue-700 dark:text-blue-400' : ''}>
            {value}
          </Text>
        </View>
        <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}
          className={accent ? 'bg-blue-200 dark:bg-blue-800' : 'bg-slate-300 dark:bg-slate-700'}>
          <Ionicons name={icon} size={22} color={accent ? '#1d4ed8' : '#64748b'} />
        </View>
      </View>
    </Card>
  );
}

export default function InstructorDashboard() {
  const router = useRouter();
  const { session } = useAuth();
  const instructorId = session?.id ?? '';
  const { data, error, loading, reload } = useAsync(
    () => getInstructorDashboard(instructorId),
    [instructorId]
  );

  if (!session) return null;
  if (loading) return <LoadingState label="Loading your dashboard…" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;

  const { sections, pendingCount, recentSubmissions, announcements } = data;
  const totalStudents = sections.reduce((sum, section) => sum + (section.enrollments?.length ?? 0), 0);
  const subjectCount = new Set(sections.map((section) => section.courses.code)).size;

  return (
    <ScrollView className="flex-1" contentContainerClassName="p-4 gap-4">
      <View className="flex-row flex-wrap">
        <Card size="full" tone="accent">
          <View className="flex-row items-center gap-4">
            <View style={{ width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' }}
              className="bg-blue-200 dark:bg-blue-800">
              <Text variant="subheading" weight="bold" className="text-blue-700 dark:text-blue-300">
                {session.initials}
              </Text>
            </View>
            <View style={{ flex: 1 }} className="gap-0.5">
              <Text variant="subheading" weight="bold">{session.name}</Text>
              <Text variant="label" color="muted">
                {session.department ?? 'Faculty'}
              </Text>
              <Text variant="caption" color="muted">
                {sections[0]
                  ? `${sections[0].semester} · ${sections[0].academic_year}`
                  : 'No assigned sections'}
              </Text>
            </View>
            <View className="rounded-full bg-green-100 px-3 py-1 dark:bg-green-900/40">
              <Text variant="caption" weight="semibold" className="text-green-700 dark:text-green-400">Active</Text>
            </View>
          </View>
        </Card>
      </View>

      <View className="lg:hidden">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          snapToInterval={212}
          snapToAlignment="start"
          contentContainerStyle={{ paddingHorizontal: 4, gap: 12 }}>
          {[
            { label: 'Sections', value: String(sections.length), icon: 'people-outline' as const, accent: true },
            { label: 'Total Students', value: String(totalStudents), icon: 'person-outline' as const },
            { label: 'Pending to Grade', value: String(pendingCount), icon: 'alert-circle-outline' as const },
            { label: 'Subjects', value: String(subjectCount), icon: 'book-outline' as const },
          ].map((item) => (
            <View key={item.label} style={{ width: 200 }}>
              <StatCard {...item} />
            </View>
          ))}
        </ScrollView>
      </View>
      <View className="hidden lg:flex lg:flex-row lg:flex-wrap lg:-m-1">
        <StatCard label="Sections" value={String(sections.length)} icon="people-outline" accent />
        <StatCard label="Total Students" value={String(totalStudents)} icon="person-outline" />
        <StatCard label="Pending to Grade" value={String(pendingCount)} icon="alert-circle-outline" />
        <StatCard label="Subjects" value={String(subjectCount)} icon="book-outline" />
      </View>

      <View className="flex-row flex-wrap">
        <Card size="twoThirds">
          <View className="gap-4">
            <View className="flex-row items-center justify-between">
              <Text variant="subheading" weight="semibold">My Sections</Text>
              <Pressable onPress={() => router.push('/instructor/section' as any)}>
                <Text variant="caption" color="accent">View all</Text>
              </Pressable>
            </View>
            <View className="gap-2">
              {sections.length === 0 && <Text variant="caption" color="muted">No sections assigned.</Text>}
              {sections.slice(0, 5).map((section) => (
                <Pressable
                  key={section.id}
                  onPress={() => router.push(`/instructor/section/${section.code}` as any)}
                  className="flex-row items-center gap-3 rounded-xl bg-slate-100 p-3 active:opacity-70 dark:bg-slate-800">
                  <View style={{ width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: section.courses.color + '22' }}>
                    <Text variant="caption" weight="bold" style={{ color: section.courses.color }}>
                      {section.courses.code.slice(0, 2)}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }} className="gap-0.5">
                    <Text variant="label" weight="semibold" numberOfLines={1}>{section.courses.title}</Text>
                    <Text variant="caption" color="muted">{section.code} · {section.schedule ?? 'TBA'}</Text>
                  </View>
                  <View className="items-end gap-1">
                    <View className="flex-row items-center gap-1">
                      <Ionicons name="person-outline" size={12} color="#94a3b8" />
                      <Text variant="caption" color="muted">{section.enrollments?.length ?? 0}</Text>
                    </View>
                  </View>
                </Pressable>
              ))}
            </View>
          </View>
        </Card>

        <Card size="third">
          <View className="gap-4">
            <View className="flex-row items-center justify-between">
              <Text variant="subheading" weight="semibold">Announcements</Text>
            </View>
            <View className="gap-3">
              {announcements.length === 0 && <Text variant="caption" color="muted">No announcements.</Text>}
              {announcements.map((item, index) => (
                <View key={item.id} className={`gap-1.5 ${index < announcements.length - 1 ? 'border-b border-slate-200 pb-3 dark:border-slate-700' : ''}`}>
                  <View className="flex-row items-center gap-2">
                    <View className="rounded-full bg-blue-100 px-2 py-0.5 dark:bg-blue-900/40">
                      <Text variant="caption" weight="semibold" className="text-blue-700 dark:text-blue-400">{item.tag}</Text>
                    </View>
                    <Text variant="caption" color="muted">{formatDate(item.published_at ?? item.created_at)}</Text>
                  </View>
                  <Text variant="label" weight="medium">{item.title}</Text>
                </View>
              ))}
            </View>
          </View>
        </Card>
      </View>

      <View className="flex-row flex-wrap">
        <Card size="full">
          <View className="gap-4">
            <View className="flex-row items-center justify-between">
              <Text variant="subheading" weight="semibold">Recent Submissions</Text>
              <Pressable onPress={() => router.push('/instructor/grading' as any)}>
                <Text variant="caption" color="accent">Grade all</Text>
              </Pressable>
            </View>
            <View className="flex-row items-center px-1">
              <View style={{ flex: 1 }}><Text variant="caption" color="muted">Student</Text></View>
              <View style={{ width: 80 }}><Text variant="caption" color="muted">Section</Text></View>
              <View style={{ flex: 1 }}><Text variant="caption" color="muted">Task</Text></View>
              <View style={{ width: 80 }} className="items-end"><Text variant="caption" color="muted">Submitted</Text></View>
              <View style={{ width: 64 }} className="items-end"><Text variant="caption" color="muted">Status</Text></View>
            </View>
            {recentSubmissions.length === 0 ? (
              <EmptyState title="No submissions yet" icon="file-tray-outline" />
            ) : (
              <View className="gap-2">
                {recentSubmissions.map((item) => (
                  <View key={item.id} className="flex-row items-center rounded-xl bg-slate-100 px-3 py-2.5 dark:bg-slate-800">
                    <View style={{ flex: 1 }}>
                      <Text variant="label" weight="medium" numberOfLines={1}>{item.profiles?.full_name ?? 'Unknown student'}</Text>
                    </View>
                    <View style={{ width: 80 }}>
                      <Text variant="caption" color="muted">{item.profiles?.section ?? item.assessments?.sections?.code ?? '—'}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text variant="label" color="muted" numberOfLines={1}>{item.assessments?.title ?? '—'}</Text>
                    </View>
                    <View style={{ width: 80 }} className="items-end">
                      <Text variant="caption" color="muted">{timeAgo(item.submitted_at)}</Text>
                    </View>
                    <View style={{ width: 64 }} className="items-end">
                      <View className={`rounded-full px-2 py-0.5 ${item.status === 'graded' ? 'bg-green-100 dark:bg-green-900/40' : 'bg-amber-100 dark:bg-amber-900/40'}`}>
                        <Text variant="caption" weight="semibold" className={item.status === 'graded' ? 'text-green-700 dark:text-green-400' : 'text-amber-700 dark:text-amber-400'}>
                          {item.status === 'graded' ? 'Graded' : 'Pending'}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        </Card>
      </View>
    </ScrollView>
  );
}
