import { useMemo, useState } from 'react';
import { ScrollView, View, Pressable, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text, TextInput } from '@/components/ui/Text';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/QueryState';
import { ModalSheet } from '@/components/ui/ModalSheet';
import { FormField } from '@/components/ui/FormField';
import { useAuth } from '@/components/context/AuthContext';
import { getAdminUsers, getInvitations, inviteUser, setUserStatus } from '@/lib/api';
import { formatDate, timeAgo, titleCase } from '@/lib/grade';
import { useAsync } from '@/hooks/useAsync';
import type { Invitation, Profile, Role, UserStatus } from '@/lib/types';

const STATUS_STYLES: Record<UserStatus, string> = {
  active: 'bg-green-100 dark:bg-green-900/40',
  pending: 'bg-amber-100 dark:bg-amber-900/40',
  suspended: 'bg-red-100 dark:bg-red-900/40',
};

const STATUS_TEXT: Record<UserStatus, string> = {
  active: 'text-green-700 dark:text-green-400',
  pending: 'text-amber-700 dark:text-amber-400',
  suspended: 'text-red-600 dark:text-red-400',
};

const ROLE_STYLES: Record<Role, string> = {
  student: 'bg-blue-100 dark:bg-blue-900/40',
  instructor: 'bg-purple-100 dark:bg-purple-900/40',
  admin: 'bg-slate-200 dark:bg-slate-700',
};

const ROLE_TEXT: Record<Role, string> = {
  student: 'text-blue-700 dark:text-blue-400',
  instructor: 'text-purple-700 dark:text-purple-400',
  admin: 'text-slate-600 dark:text-slate-300',
};

const FILTERS: Array<{ id: 'all' | Role | 'pending' | 'suspended'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'student', label: 'Students' },
  { id: 'instructor', label: 'Instructors' },
  { id: 'pending', label: 'Pending' },
  { id: 'suspended', label: 'Suspended' },
];

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <Card size="quarter" tone={accent ? 'accent' : 'default'}>
      <View style={{ minHeight: 80 }} className="justify-center gap-0.5">
        <Text variant="label" color="muted">{label}</Text>
        <Text variant="heading" weight="bold" className={accent ? 'text-blue-700 dark:text-blue-400' : ''}>
          {value}
        </Text>
      </View>
    </Card>
  );
}

export default function UsersPage() {
  const { session } = useAuth();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | Role | 'pending' | 'suspended'>('all');
  const [busyId, setBusyId] = useState('');
  const [actionError, setActionError] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);

  const users = useAsync(() => getAdminUsers(), []);
  const invitations = useAsync(() => getInvitations(), []);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (users.data ?? []).filter((profile) => {
      if (filter === 'pending' && profile.status !== 'pending') return false;
      if (filter === 'suspended' && profile.status !== 'suspended') return false;
      if ((filter === 'student' || filter === 'instructor' || filter === 'admin') && profile.role !== filter) {
        return false;
      }
      if (!term) return true;
      return [profile.full_name, profile.email, profile.student_no, profile.program]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term));
    });
  }, [users.data, search, filter]);

  async function changeStatus(profile: Profile, status: UserStatus) {
    setActionError('');
    setBusyId(profile.id);
    try {
      await setUserStatus(profile.id, status);
      users.reload();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Could not update the user');
    } finally {
      setBusyId('');
    }
  }

  return (
    <ScrollView className="flex-1" contentContainerClassName="p-4 gap-4">
      <View className="flex-row flex-wrap">
        <Stat label="Total Users" value={String(users.data?.length ?? 0)} accent />
        <Stat label="Students" value={String((users.data ?? []).filter((p) => p.role === 'student').length)} />
        <Stat label="Instructors" value={String((users.data ?? []).filter((p) => p.role === 'instructor').length)} />
        <Stat label="Pending" value={String((users.data ?? []).filter((p) => p.status === 'pending').length)} />
      </View>

      <Card size="full">
        <View className="gap-4">
          <View className="gap-3 lg:flex-row lg:items-center lg:justify-between">
            <View className="gap-0.5">
              <Text variant="subheading" weight="semibold">All Users</Text>
              <Text variant="caption" color="muted">
                Approve new accounts, suspend access, or invite faculty and staff.
              </Text>
            </View>
            <View className="flex-row items-center gap-2">
              <View className="flex-1 flex-row items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 dark:border-slate-700 lg:w-64">
                <Ionicons name="search-outline" size={14} color="#94a3b8" />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search users…"
                  className="flex-1 bg-transparent p-0 text-sm text-slate-900 dark:text-slate-100"
                  placeholderTextColor="#94a3b8"
                />
              </View>
              <Pressable
                onPress={() => setInviteOpen(true)}
                className="flex-row items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 active:opacity-80">
                <Ionicons name="add" size={14} color="#fff" />
                <Text variant="label" weight="semibold" color="white">Invite</Text>
              </Pressable>
            </View>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row gap-2">
              {FILTERS.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => setFilter(item.id)}
                  className={`rounded-full px-3 py-1 ${
                    filter === item.id
                      ? 'bg-blue-700'
                      : 'bg-slate-100 dark:bg-slate-800'
                  }`}>
                  <Text
                    variant="caption"
                    weight="semibold"
                    className={filter === item.id ? 'text-white' : 'text-slate-600 dark:text-slate-300'}>
                    {item.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>

          {actionError ? (
            <View className="flex-row items-center gap-2 rounded-xl bg-red-50 px-4 py-3 dark:bg-red-900/20">
              <Ionicons name="alert-circle-outline" size={16} color="#ef4444" />
              <Text className="flex-1 text-sm text-red-600 dark:text-red-400">{actionError}</Text>
            </View>
          ) : null}

          {users.loading ? (
            <LoadingState label="Loading users…" />
          ) : users.error ? (
            <ErrorState error={users.error} onRetry={users.reload} />
          ) : rows.length === 0 ? (
            <EmptyState title="No matching users" icon="people-outline" />
          ) : (
            <View className="gap-2">
              <View className="flex-row items-center px-1">
                <View style={{ flex: 1.6 }}><Text variant="caption" color="muted">Name</Text></View>
                <View style={{ width: 96 }}><Text variant="caption" color="muted">Role</Text></View>
                <View style={{ flex: 1 }}><Text variant="caption" color="muted">Program / Dept</Text></View>
                <View style={{ width: 88 }} className="items-end">
                  <Text variant="caption" color="muted">Status</Text>
                </View>
                <View style={{ width: 116 }} className="items-end">
                  <Text variant="caption" color="muted">Action</Text>
                </View>
              </View>

              {rows.map((profile) => {
                const busy = busyId === profile.id;
                return (
                  <View
                    key={profile.id}
                    className="flex-row items-center rounded-xl bg-slate-100 px-3 py-3 dark:bg-slate-800">
                    <View style={{ flex: 1.6 }}>
                      <Text variant="label" weight="medium" numberOfLines={1}>{profile.full_name}</Text>
                      <Text variant="caption" color="muted" numberOfLines={1}>{profile.email}</Text>
                    </View>
                    <View style={{ width: 96 }}>
                      <View className={`self-start rounded-full px-2 py-0.5 ${ROLE_STYLES[profile.role]}`}>
                        <Text variant="caption" weight="semibold" className={ROLE_TEXT[profile.role]}>
                          {titleCase(profile.role)}
                        </Text>
                      </View>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text variant="label" color="muted" numberOfLines={1}>
                        {profile.program ?? profile.department ?? profile.student_no ?? '—'}
                      </Text>
                      <Text variant="caption" color="muted">
                        {profile.student_no ? `Joined ${formatDate(profile.created_at)}` : `Added ${timeAgo(profile.created_at)}`}
                      </Text>
                    </View>
                    <View style={{ width: 88 }} className="items-end">
                      <View className={`rounded-full px-2 py-0.5 ${STATUS_STYLES[profile.status]}`}>
                        <Text variant="caption" weight="semibold" className={STATUS_TEXT[profile.status]}>
                          {titleCase(profile.status)}
                        </Text>
                      </View>
                    </View>
                    <View style={{ width: 116 }} className="items-end">
                      {busy ? (
                        <ActivityIndicator size="small" color="#1d4ed8" />
                      ) : profile.status === 'pending' ? (
                        <Pressable
                          onPress={() => changeStatus(profile, 'active')}
                          className="rounded-lg bg-green-600 px-2.5 py-1 active:opacity-80">
                          <Text variant="caption" weight="semibold" color="white">Approve</Text>
                        </Pressable>
                      ) : profile.status === 'active' ? (
                        <Pressable
                          onPress={() => changeStatus(profile, 'suspended')}
                          className="rounded-lg bg-red-100 px-2.5 py-1 active:opacity-80 dark:bg-red-900/40">
                          <Text variant="caption" weight="semibold" className="text-red-600 dark:text-red-400">
                            Suspend
                          </Text>
                        </Pressable>
                      ) : (
                        <Pressable
                          onPress={() => changeStatus(profile, 'active')}
                          className="rounded-lg bg-green-100 px-2.5 py-1 active:opacity-80 dark:bg-green-900/40">
                          <Text variant="caption" weight="semibold" className="text-green-700 dark:text-green-400">
                            Reactivate
                          </Text>
                        </Pressable>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </Card>

      <Card size="full">
        <View className="gap-3">
          <View className="flex-row items-center justify-between">
            <Text variant="subheading" weight="semibold">Invitations</Text>
            <Text variant="caption" color="muted">{invitations.data?.length ?? 0} total</Text>
          </View>
          {invitations.loading ? (
            <LoadingState label="Loading invitations…" />
          ) : invitations.error ? (
            <ErrorState error={invitations.error} onRetry={invitations.reload} />
          ) : (invitations.data ?? []).length === 0 ? (
            <EmptyState
              title="No invitations yet"
              description="Invite an instructor or staff member to let them sign up."
              icon="mail-outline"
            />
          ) : (
            (invitations.data ?? []).map((invite: Invitation) => (
              <View key={invite.id} className="flex-row items-center rounded-xl bg-slate-100 px-3 py-2.5 dark:bg-slate-800">
                <Ionicons name="mail-outline" size={16} color="#94a3b8" />
                <View style={{ flex: 1 }} className="ml-2">
                  <Text variant="label" weight="medium" numberOfLines={1}>{invite.email}</Text>
                  <Text variant="caption" color="muted">
                    {titleCase(invite.role)} · invited {timeAgo(invite.created_at)}
                  </Text>
                </View>
                <View className="rounded-full bg-blue-100 px-2 py-0.5 dark:bg-blue-900/40">
                  <Text variant="caption" weight="semibold" className="text-blue-700 dark:text-blue-400">
                    {titleCase(invite.status)}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>
      </Card>

      <InviteModal
        visible={inviteOpen}
        onClose={() => setInviteOpen(false)}
        invitedBy={session?.id ?? ''}
        onInvited={() => {
          invitations.reload();
          setInviteOpen(false);
        }}
      />
    </ScrollView>
  );
}

function InviteModal({
  visible,
  onClose,
  invitedBy,
  onInvited,
}: {
  visible: boolean;
  onClose: () => void;
  invitedBy: string;
  onInvited: () => void;
}) {
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<Role>('instructor');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    setError('');
    setBusy(true);
    try {
      await inviteUser({ email, fullName, role, invitedBy });
      setEmail('');
      setFullName('');
      setRole('instructor');
      onInvited();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not send the invitation');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalSheet
      visible={visible}
      title="Invite a user"
      subtitle="The invitation is recorded for auditing. Share the sign-up link with them separately."
      onClose={onClose}>
      <FormField label="Email address" value={email} onChangeText={setEmail} placeholder="name@iscp.edu.ph" autoCapitalize="none" keyboardType="email-address" />
      <FormField label="Full name" value={fullName} onChangeText={setFullName} placeholder="Prof. Juan Dela Cruz" />

      <View className="gap-1.5">
        <Text variant="caption" weight="semibold" color="muted">Role</Text>
        <View className="flex-row gap-2">
          {(['instructor', 'admin', 'student'] as Role[]).map((option) => (
            <Pressable
              key={option}
              onPress={() => setRole(option)}
              className={`flex-1 items-center rounded-lg border px-3 py-2 ${
                role === option
                  ? 'border-blue-700 bg-blue-50 dark:bg-blue-900/30'
                  : 'border-slate-200 dark:border-slate-700'
              }`}>
              <Text
                variant="label"
                weight="semibold"
                className={role === option ? 'text-blue-700 dark:text-blue-400' : 'text-slate-500'}>
                {titleCase(option)}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {error ? (
        <Text variant="caption" className="text-red-600 dark:text-red-400">{error}</Text>
      ) : null}

      <Pressable
        onPress={submit}
        disabled={busy || !email.trim()}
        className={`w-full rounded-xl p-3 ${busy || !email.trim() ? 'bg-slate-200 dark:bg-slate-700' : 'bg-blue-700 active:bg-blue-800'}`}>
        {busy ? (
          <View className="flex-row items-center justify-center gap-2">
            <ActivityIndicator size="small" color="#fff" />
            <Text variant="label" weight="bold" color="white">Saving…</Text>
          </View>
        ) : (
          <Text
            variant="label"
            weight="bold"
            className={email.trim() ? 'text-center text-white' : 'text-center text-slate-400 dark:text-slate-500'}>
            Record Invitation
          </Text>
        )}
      </Pressable>
    </ModalSheet>
  );
}
