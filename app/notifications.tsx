import { ScrollView, View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/Text';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/QueryState';
import { useAuth } from '@/components/context/AuthContext';
import { getNotificationFeed, type NotificationKind } from '@/lib/api';
import { timeAgo } from '@/lib/grade';
import { useAsync } from '@/hooks/useAsync';

const KIND_STYLE: Record<
  NotificationKind,
  { icon: keyof typeof Ionicons.glyphMap; iconColor: string; chip: string; label: string }
> = {
  announcement: {
    icon: 'megaphone-outline',
    iconColor: '#1d4ed8',
    chip: 'bg-blue-100 dark:bg-blue-900/40',
    label: 'Announcement',
  },
  deadline: {
    icon: 'alarm-outline',
    iconColor: '#d97706',
    chip: 'bg-amber-100 dark:bg-amber-900/40',
    label: 'Deadline',
  },
  grade: {
    icon: 'ribbon-outline',
    iconColor: '#16a34a',
    chip: 'bg-green-100 dark:bg-green-900/40',
    label: 'Grade',
  },
  submission: {
    icon: 'document-text-outline',
    iconColor: '#7c3aed',
    chip: 'bg-violet-100 dark:bg-violet-900/40',
    label: 'Submission',
  },
  approval: {
    icon: 'person-add-outline',
    iconColor: '#0891b2',
    chip: 'bg-cyan-100 dark:bg-cyan-900/40',
    label: 'Approval',
  },
};

export default function Notifications() {
  const { session, loaded } = useAuth();
  const router = useRouter();

  const { data, error, loading, reload } = useAsync(
    () => (session ? getNotificationFeed(session.id, session.role) : Promise.resolve([])),
    [session?.id, session?.role]
  );

  if (!loaded) return null;
  if (!session) return <Redirect href="/auth/login" />;

  function goBack() {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace(session!.homePath as any);
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950" edges={['top', 'bottom']}>
      <View className="flex-row items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-950">
        <Pressable
          onPress={goBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          className="h-9 w-9 items-center justify-center rounded-full hover:bg-slate-100 active:opacity-70 dark:hover:bg-slate-800">
          <Ionicons name="arrow-back" size={20} color="#64748b" />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text variant="subheading" weight="semibold">
            Notifications
          </Text>
          <Text variant="caption" color="muted">
            Announcements and recent activity
          </Text>
        </View>
        <Pressable
          onPress={reload}
          accessibilityRole="button"
          accessibilityLabel="Refresh notifications"
          className="h-9 w-9 items-center justify-center rounded-full hover:bg-slate-100 active:opacity-70 dark:hover:bg-slate-800">
          <Ionicons name="refresh" size={18} color="#64748b" />
        </Pressable>
      </View>

      <ScrollView className="flex-1" contentContainerClassName="p-4 gap-3">
        {loading ? (
          <LoadingState label="Loading notifications…" />
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : !data || data.length === 0 ? (
          <Card size="full">
            <EmptyState
              title="You're all caught up"
              description="Announcements, deadlines and grading updates will appear here."
              icon="notifications-off-outline"
            />
          </Card>
        ) : (
          data.map((item) => {
            const style = KIND_STYLE[item.kind];
            return (
              <Card key={item.id} size="full">
                <View className="flex-row items-start gap-3">
                  <View
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 12,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                    className={style.chip}>
                    <Ionicons name={style.icon} size={19} color={style.iconColor} />
                  </View>
                  <View style={{ flex: 1 }} className="gap-1">
                    <View className="flex-row items-center gap-2">
                      <Text
                        variant="caption"
                        weight="semibold"
                        className="text-slate-500 dark:text-slate-400">
                        {style.label}
                      </Text>
                      <Text variant="caption" color="muted">
                        · {timeAgo(item.date)}
                      </Text>
                    </View>
                    <Text variant="label" weight="semibold" numberOfLines={2}>
                      {item.title}
                    </Text>
                    <Text variant="caption" color="muted" numberOfLines={3}>
                      {item.body}
                    </Text>
                  </View>
                </View>
              </Card>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
