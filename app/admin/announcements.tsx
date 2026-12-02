import { useMemo, useState } from 'react';
import { ScrollView, View, Pressable, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text, TextInput } from '@/components/ui/Text';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/QueryState';
import { ModalSheet } from '@/components/ui/ModalSheet';
import { FormField } from '@/components/ui/FormField';
import { useAuth } from '@/components/context/AuthContext';
import {
  createAnnouncement,
  getAdminAnnouncements,
  setAnnouncementStatus,
} from '@/lib/api';
import { formatDate, titleCase } from '@/lib/grade';
import { useAsync } from '@/hooks/useAsync';
import type { Announcement } from '@/lib/types';

const TAGS = ['General', 'Enrollment', 'Exams', 'System', 'Holiday', 'Meeting'];

export default function AnnouncementsPage() {
  const { session } = useAuth();
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [actionError, setActionError] = useState('');
  const announcements = useAsync(() => getAdminAnnouncements(), []);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (announcements.data ?? []).filter(
      (item) => !term || item.title.toLowerCase().includes(term) || item.body.toLowerCase().includes(term)
    );
  }, [announcements.data, search]);

  const all = announcements.data ?? [];
  const published = all.filter((item) => item.status === 'published').length;

  async function toggle(item: Announcement) {
    setActionError('');
    setBusyId(item.id);
    try {
      await setAnnouncementStatus(item.id, item.status === 'published' ? 'draft' : 'published');
      announcements.reload();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Could not update the announcement');
    } finally {
      setBusyId('');
    }
  }

  return (
    <ScrollView className="flex-1" contentContainerClassName="p-4 gap-4">
      <View className="flex-row flex-wrap">
        <Card size="full" tone="accent">
          <View className="gap-3 lg:flex-row lg:items-center lg:justify-between">
            <View className="flex-row items-center gap-3">
              <View
                style={{ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}
                className="bg-blue-200 dark:bg-blue-800">
                <Ionicons name="megaphone" size={22} color="#1d4ed8" />
              </View>
              <View>
                <Text variant="subheading" weight="bold">Announcements</Text>
                <Text variant="caption" color="muted">
                  {published} published · {all.length - published} drafts
                </Text>
              </View>
            </View>
            <Pressable
              onPress={() => setCreateOpen(true)}
              className="flex-row items-center gap-1.5 self-start rounded-lg bg-blue-700 px-4 py-2 active:opacity-80">
              <Ionicons name="add" size={16} color="#fff" />
              <Text variant="label" weight="semibold" color="white">New Announcement</Text>
            </Pressable>
          </View>
        </Card>
      </View>

      <Card size="full">
        <View className="gap-4">
          <View className="gap-3 lg:flex-row lg:items-center lg:justify-between">
            <Text variant="subheading" weight="semibold">All Announcements</Text>
            <View className="flex-row items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 dark:border-slate-700 lg:w-64">
              <Ionicons name="search-outline" size={14} color="#94a3b8" />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search…"
                className="flex-1 bg-transparent p-0 text-sm text-slate-900 dark:text-slate-100"
                placeholderTextColor="#94a3b8"
              />
            </View>
          </View>

          {actionError ? (
            <View className="flex-row items-center gap-2 rounded-xl bg-red-50 px-4 py-3 dark:bg-red-900/20">
              <Ionicons name="alert-circle-outline" size={16} color="#ef4444" />
              <Text className="flex-1 text-sm text-red-600 dark:text-red-400">{actionError}</Text>
            </View>
          ) : null}

          {announcements.loading ? (
            <LoadingState label="Loading announcements…" />
          ) : announcements.error ? (
            <ErrorState error={announcements.error} onRetry={announcements.reload} />
          ) : rows.length === 0 ? (
            <EmptyState
              title="No announcements yet"
              description="Publish an update for students and faculty."
              icon="megaphone-outline"
            />
          ) : (
            <View className="gap-3">
              {rows.map((item) => (
                <View key={item.id} className="gap-2 rounded-xl bg-slate-100 p-4 dark:bg-slate-800">
                  <View className="flex-row items-center justify-between gap-3">
                    <View className="flex-row items-center gap-2">
                      <View className="rounded-full bg-blue-100 px-2 py-0.5 dark:bg-blue-900/40">
                        <Text variant="caption" weight="semibold" className="text-blue-700 dark:text-blue-400">
                          {item.tag}
                        </Text>
                      </View>
                      <View
                        className={`rounded-full px-2 py-0.5 ${
                          item.status === 'published'
                            ? 'bg-green-100 dark:bg-green-900/40'
                            : 'bg-amber-100 dark:bg-amber-900/40'
                        }`}>
                        <Text
                          variant="caption"
                          weight="semibold"
                          className={
                            item.status === 'published'
                              ? 'text-green-700 dark:text-green-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }>
                          {titleCase(item.status)}
                        </Text>
                      </View>
                    </View>
                    {busyId === item.id ? (
                      <ActivityIndicator size="small" color="#1d4ed8" />
                    ) : (
                      <Pressable
                        onPress={() => toggle(item)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 active:opacity-70 dark:border-slate-600">
                        <Text variant="caption" weight="semibold" color="muted">
                          {item.status === 'published' ? 'Unpublish' : 'Publish'}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                  <Text variant="label" weight="semibold">{item.title}</Text>
                  <Text variant="caption" color="muted" numberOfLines={3}>{item.body}</Text>
                  <View className="flex-row items-center gap-3 pt-1">
                    <View className="flex-row items-center gap-1">
                      <Ionicons name="calendar-outline" size={11} color="#94a3b8" />
                      <Text variant="caption" color="muted">
                        {formatDate(item.published_at ?? item.created_at)}
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </Card>

      <AnnouncementModal
        visible={createOpen}
        onClose={() => setCreateOpen(false)}
        authorId={session?.id ?? ''}
        onCreated={() => {
          announcements.reload();
          setCreateOpen(false);
        }}
      />
    </ScrollView>
  );
}

function AnnouncementModal({
  visible,
  onClose,
  authorId,
  onCreated,
}: {
  visible: boolean;
  onClose: () => void;
  authorId: string;
  onCreated: () => void;
}) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [tag, setTag] = useState(TAGS[0]);
  const [publish, setPublish] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const valid = title.trim().length > 2 && body.trim().length > 5;

  async function submit() {
    setError('');
    setBusy(true);
    try {
      await createAnnouncement({
        title,
        body,
        tag,
        status: publish ? 'published' : 'draft',
        authorId,
      });
      setTitle('');
      setBody('');
      setTag(TAGS[0]);
      setPublish(true);
      onCreated();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create the announcement');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalSheet
      visible={visible}
      title="New announcement"
      subtitle="Published announcements appear on student and instructor dashboards."
      onClose={onClose}>
      <FormField label="Title" value={title} onChangeText={setTitle} placeholder="Enrollment for 2nd Semester Now Open" />
      <FormField
        label="Body"
        value={body}
        onChangeText={setBody}
        placeholder="Write the announcement…"
        multiline
      />

      <View className="gap-1.5">
        <Text variant="caption" weight="semibold" color="muted">Tag</Text>
        <View className="flex-row flex-wrap gap-2">
          {TAGS.map((option) => (
            <Pressable
              key={option}
              onPress={() => setTag(option)}
              className={`rounded-lg border px-3 py-1.5 ${
                tag === option ? 'border-blue-700 bg-blue-50 dark:bg-blue-900/30' : 'border-slate-200 dark:border-slate-700'
              }`}>
              <Text
                variant="caption"
                weight="semibold"
                className={tag === option ? 'text-blue-700 dark:text-blue-400' : 'text-slate-500'}>
                {option}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <Pressable
        onPress={() => setPublish((value) => !value)}
        className="flex-row items-center gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
        <Ionicons name={publish ? 'checkbox' : 'square-outline'} size={20} color={publish ? '#1d4ed8' : '#94a3b8'} />
        <View className="flex-1">
          <Text variant="label" weight="medium">Publish immediately</Text>
          <Text variant="caption" color="muted">Unchecked saves the announcement as a draft.</Text>
        </View>
      </Pressable>

      {error ? <Text variant="caption" className="text-red-600 dark:text-red-400">{error}</Text> : null}

      <Pressable
        onPress={submit}
        disabled={!valid || busy}
        className={`w-full rounded-xl p-3 ${valid && !busy ? 'bg-blue-700 active:bg-blue-800' : 'bg-slate-200 dark:bg-slate-700'}`}>
        {busy ? (
          <View className="flex-row items-center justify-center gap-2">
            <ActivityIndicator size="small" color="#fff" />
            <Text variant="label" weight="bold" color="white">Saving…</Text>
          </View>
        ) : (
          <Text
            variant="label"
            weight="bold"
            className={valid ? 'text-center text-white' : 'text-center text-slate-400 dark:text-slate-500'}>
            {publish ? 'Publish Announcement' : 'Save Draft'}
          </Text>
        )}
      </Pressable>
    </ModalSheet>
  );
}
