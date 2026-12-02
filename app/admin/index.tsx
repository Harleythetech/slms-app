import { ScrollView, View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { Text } from '@/components/ui/Text';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/QueryState';
import { useAuth } from '@/components/context/AuthContext';
import { getAdminDashboard } from '@/lib/api';
import { formatDate, titleCase } from '@/lib/grade';
import { useAsync } from '@/hooks/useAsync';

function StatCard({
  label,
  value,
  icon,
  accent = false,
}: {
  label: string;
  value: string;
  icon: keyof typeof Ionicons.glyphMap;
  accent?: boolean;
}) {
  return (
    <Card size="quarter" tone={accent ? 'accent' : 'default'}>
      <View style={{ minHeight: 80 }} className="flex-row items-center justify-between gap-3">
        <View className="gap-0.5">
          <Text variant="label" color="muted">{label}</Text>
          <Text
            variant="heading"
            weight="bold"
            className={accent ? 'text-blue-700 dark:text-blue-400' : ''}>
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

const STATUS_STYLES = {
  active: 'bg-green-100 dark:bg-green-900/40',
  pending: 'bg-amber-100 dark:bg-amber-900/40',
  suspended: 'bg-red-100 dark:bg-red-900/40',
} as const;

const STATUS_TEXT = {
  active: 'text-green-700 dark:text-green-400',
  pending: 'text-amber-700 dark:text-amber-400',
  suspended: 'text-red-600 dark:text-red-400',
} as const;

export default function AdminDashboard() {
  const router = useRouter();
  const { session } = useAuth();
  const { data, error, loading, reload } = useAsync(() => getAdminDashboard(), []);

  if (!session) return null;
  if (loading) return <LoadingState label="Loading administration data…" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;

  const { counts, recentProfiles, courses, announcements } = data;
  const semester = 'Current semester';

  const stats = [
    { label: 'Total Users', value: String(counts.users ?? 0), icon: 'people-outline' as const, accent: true },
    { label: 'Active Courses', value: String(counts.active_courses ?? 0), icon: 'book-outline' as const },
    { label: 'Pending Approvals', value: String(counts.pending ?? 0), icon: 'alert-circle-outline' as const },
    { label: 'Enrollments', value: String(counts.enrolled ?? 0), icon: 'school-outline' as const },
  ];

  return (
    <ScrollView className="flex-1" contentContainerClassName="p-4 gap-4">
      <View className="flex-row flex-wrap">
        <Card size="full" tone="accent">
          <View className="flex-row items-center gap-4">
            <View
              style={{ width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' }}
              className="bg-blue-200 dark:bg-blue-800">
              <Text variant="subheading" weight="bold" className="text-blue-700 dark:text-blue-300">
                {session.initials}
              </Text>
            </View>
            <View style={{ flex: 1 }} className="gap-0.5">
              <Text variant="subheading" weight="bold">Admin Dashboard</Text>
              <Text variant="label" color="muted">{session.name}</Text>
              <Text variant="caption" color="muted">
                {semester} · {counts.students ?? 0} students · {counts.instructors ?? 0} instructors
              </Text>
            </View>
            <View className="rounded-full bg-green-100 px-3 py-1 dark:bg-green-900/40">
              <Text variant="caption" weight="semibold" className="text-green-700 dark:text-green-400">
                Operational
              </Text>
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
          {stats.map((item) => (
            <View key={item.label} style={{ width: 200 }}>
              <StatCard {...item} />
            </View>
          ))}
        </ScrollView>
      </View>
      <View className="hidden lg:-m-1 lg:flex lg:flex-row lg:flex-wrap">
        {stats.map((item) => (
          <StatCard key={item.label} {...item} />
        ))}
      </View>

      <View className="flex-row flex-wrap">
        <Card size="twoThirds">
          <View className="gap-4">
            <View className="flex-row items-center justify-between">
              <Text variant="subheading" weight="semibold">Recent User Registrations</Text>
              <Pressable onPress={() => router.push('/admin/users' as any)}>
                <Text variant="caption" color="accent">View all</Text>
              </Pressable>
            </View>
            <View className="flex-row items-center px-1">
              <View style={{ flex: 1.4 }}><Text variant="caption" color="muted">Name</Text></View>
              <View style={{ width: 80 }}><Text variant="caption" color="muted">Role</Text></View>
              <View style={{ flex: 1 }}><Text variant="caption" color="muted">ID</Text></View>
              <View style={{ width: 84 }} className="items-end">
                <Text variant="caption" color="muted">Status</Text>
              </View>
            </View>
            {recentProfiles.length === 0 ? (
              <EmptyState title="No users yet" icon="people-outline" />
            ) : (
              <View className="gap-2">
                {recentProfiles.map((profile) => (
                  <View
                    key={profile.id}
                    className="flex-row items-center rounded-xl bg-slate-100 px-3 py-2.5 dark:bg-slate-800">
                    <View style={{ flex: 1.4 }}>
                      <Text variant="label" weight="medium" numberOfLines={1}>{profile.full_name}</Text>
                      <Text variant="caption" color="muted">
                        Joined {formatDate(profile.created_at)}
                      </Text>
                    </View>
                    <View style={{ width: 80 }}>
                      <Text variant="caption" color="muted">{titleCase(profile.role)}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text variant="label" color="muted" numberOfLines={1}>
                        {profile.student_no ?? '—'}
                      </Text>
                    </View>
                    <View style={{ width: 84 }} className="items-end">
                      <View className={`rounded-full px-2 py-0.5 ${STATUS_STYLES[profile.status]}`}>
                        <Text variant="caption" weight="semibold" className={STATUS_TEXT[profile.status]}>
                          {titleCase(profile.status)}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        </Card>

        <Card size="third">
          <View className="gap-4">
            <View className="flex-row items-center justify-between">
              <Text variant="subheading" weight="semibold">Announcements</Text>
              <Pressable onPress={() => router.push('/admin/announcements' as any)}>
                <Text variant="caption" color="accent">See all</Text>
              </Pressable>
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

      <View className="flex-row flex-wrap">
        <Card size="full">
          <View className="gap-4">
            <View className="flex-row items-center justify-between">
              <Text variant="subheading" weight="semibold">Course Overview</Text>
              <Pressable onPress={() => router.push('/admin/courses' as any)}>
                <Text variant="caption" color="accent">Manage</Text>
              </Pressable>
            </View>
            <View className="flex-row items-center px-1">
              <View style={{ width: 60 }}><Text variant="caption" color="muted">Code</Text></View>
              <View style={{ flex: 1 }}><Text variant="caption" color="muted">Title</Text></View>
              <View style={{ width: 110 }}><Text variant="caption" color="muted">Instructor</Text></View>
              <View style={{ width: 70 }} className="items-end">
                <Text variant="caption" color="muted">Sections</Text>
              </View>
              <View style={{ width: 80 }} className="items-end">
                <Text variant="caption" color="muted">Status</Text>
              </View>
            </View>
            {courses.length === 0 ? (
              <EmptyState title="No courses yet" description="Create a course to get started." icon="book-outline" />
            ) : (
              <View className="gap-2">
                {courses.map((course) => (
                  <View
                    key={course.id}
                    className="flex-row items-center rounded-xl bg-slate-100 px-3 py-3 dark:bg-slate-800">
                    <View style={{ width: 60 }}>
                      <Text variant="label" weight="bold" className="text-blue-700 dark:text-blue-400">
                        {course.code}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text variant="label" weight="medium" numberOfLines={1}>{course.title}</Text>
                    </View>
                    <View style={{ width: 110 }}>
                      <Text variant="caption" color="muted" numberOfLines={1}>
                        {course.instructor?.full_name ?? 'Unassigned'}
                      </Text>
                    </View>
                    <View style={{ width: 70 }} className="items-end">
                      <Text variant="label" color="muted">{course.sections?.length ?? 0}</Text>
                    </View>
                    <View style={{ width: 80 }} className="items-end">
                      <View
                        className={`rounded-full px-2 py-0.5 ${
                          course.status === 'active'
                            ? 'bg-green-100 dark:bg-green-900/40'
                            : 'bg-slate-200 dark:bg-slate-700'
                        }`}>
                        <Text
                          variant="caption"
                          weight="semibold"
                          className={
                            course.status === 'active'
                              ? 'text-green-700 dark:text-green-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }>
                          {titleCase(course.status)}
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
