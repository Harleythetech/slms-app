import { ScrollView, View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { Text } from '@/components/ui/Text';
import { Card } from '@/components/ui/card';
import { useAuth } from '@/components/context/AuthContext';
import { getStudentGrades } from '@/lib/api';
import { computeGwa } from '@/lib/grade';
import { useAsync } from '@/hooks/useAsync';

function InfoRow({
  label,
  value,
  icon,
  action,
  last = false,
  onAction,
}: {
  label: string;
  value: string;
  icon: keyof typeof Ionicons.glyphMap;
  action?: string;
  last?: boolean;
  onAction?: () => void;
}) {
  return (
    <View
      className={`flex-row items-center gap-3 py-3 ${!last ? 'border-b border-slate-200 dark:border-slate-700' : ''}`}>
      <View
        style={{ width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}
        className="bg-slate-100 dark:bg-slate-800">
        <Ionicons name={icon} size={18} color="#64748b" />
      </View>
      <View className="flex-1 gap-0.5">
        <Text variant="caption" color="muted">{label}</Text>
        <Text variant="label" weight="medium">{value}</Text>
      </View>
      {action && (
        <Pressable onPress={onAction}>
          <Text variant="caption" weight="semibold" color="accent">{action}</Text>
        </Pressable>
      )}
    </View>
  );
}

function SectionCard({
  title,
  icon,
  children,
}: {
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  children: React.ReactNode;
}) {
  return (
    <Card size="full">
      <View className="gap-3">
        <View className="flex-row items-center gap-2">
          <Ionicons name={icon} size={18} color="#1d4ed8" />
          <Text variant="subheading" weight="semibold">{title}</Text>
        </View>
        <View className="h-px bg-slate-200 dark:bg-slate-700" />
        {children}
      </View>
    </Card>
  );
}

export default function Profile() {
  const router = useRouter();
  const { session, logout } = useAuth();
  const studentId = session?.id ?? '';
  const { data } = useAsync(() => getStudentGrades(studentId), [studentId]);

  if (!session) return null;

  const enrollments = data?.enrollments ?? [];
  const gwa = computeGwa(
    enrollments.map((enrollment) => ({
      finalGrade: enrollment.final_grade,
      units: enrollment.sections?.courses.units ?? 0,
    }))
  );
  const units = enrollments.reduce(
    (sum, enrollment) => sum + (enrollment.sections?.courses.units ?? 0),
    0
  );
  const semester = enrollments[0]?.sections
    ? `${enrollments[0].sections.semester} · ${enrollments[0].sections.academic_year}`
    : 'No active semester';

  const accountItems = [
    { label: 'Email Address', value: session.email, icon: 'mail-outline' as const },
    { label: 'Phone Number', value: session.phone ?? 'Not set', icon: 'call-outline' as const },
    {
      label: 'Password',
      value: '••••••••••',
      icon: 'lock-closed-outline' as const,
      action: 'Change',
    },
  ];

  const personalItems = [
    { label: 'Full Name', value: session.name, icon: 'person-outline' as const },
    { label: 'Date of Birth', value: session.birthdate ?? 'Not set', icon: 'calendar-outline' as const },
    { label: 'Gender', value: session.gender ?? 'Not set', icon: 'transgender-outline' as const },
    { label: 'Home Address', value: session.address ?? 'Not set', icon: 'home-outline' as const },
  ];

  const academicItems = [
    { label: 'Student ID', value: session.studentNo ?? '—', icon: 'card-outline' as const },
    { label: 'Course / Program', value: session.program ?? 'Not set', icon: 'school-outline' as const },
    { label: 'Year Level', value: session.yearLevel ?? 'Not set', icon: 'layers-outline' as const },
    { label: 'Section', value: session.section ?? 'Not set', icon: 'people-outline' as const },
    { label: 'Academic Year', value: semester, icon: 'calendar-number-outline' as const },
  ];

  return (
    <ScrollView className="flex-1" contentContainerClassName="p-4 gap-4">
      <View className="flex-row flex-wrap">
        <Card size="full" tone="accent">
          <View className="items-center gap-4 lg:flex-row lg:items-center">
            <View
              style={{ width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center' }}
              className="bg-blue-200 dark:bg-blue-800">
              <Text variant="heading" weight="bold" className="text-blue-700 dark:text-blue-300" style={{ fontSize: 32 }}>
                {session.initials}
              </Text>
            </View>

            <View className="flex-1 items-center gap-1 lg:items-start">
              <Text variant="heading" weight="bold">{session.name}</Text>
              <Text variant="label" color="muted">
                {session.studentNo ?? '—'} · {session.program ?? 'Program not set'}
              </Text>
              <Text variant="caption" color="muted">
                {session.yearLevel ?? '—'} · {session.section ?? '—'} · {semester}
              </Text>
              <View className="mt-1 flex-row flex-wrap justify-center gap-2 lg:justify-start">
                <View className="rounded-full bg-green-100 px-3 py-1 dark:bg-green-900/40">
                  <Text variant="caption" weight="semibold" className="text-green-700 dark:text-green-400">
                    Enrolled
                  </Text>
                </View>
                <View className="rounded-full bg-blue-100 px-3 py-1 dark:bg-blue-900/40">
                  <Text variant="caption" weight="semibold" className="text-blue-700 dark:text-blue-400">
                    GWA {gwa}
                  </Text>
                </View>
                <View className="rounded-full bg-slate-100 px-3 py-1 dark:bg-slate-800">
                  <Text variant="caption" weight="semibold" color="muted">{units} Units</Text>
                </View>
              </View>
            </View>
          </View>
        </Card>
      </View>

      <View className="flex-row flex-wrap">
        <View className="w-full lg:w-1/2">
          <SectionCard title="Account" icon="shield-checkmark-outline">
            {accountItems.map((item, index) => (
              <InfoRow
                key={item.label}
                {...item}
                last={index === accountItems.length - 1}
                onAction={() => router.push('/auth/forgot-password' as any)}
              />
            ))}
          </SectionCard>

          <SectionCard title="Personal Information" icon="person-circle-outline">
            {personalItems.map((item, index) => (
              <InfoRow key={item.label} {...item} last={index === personalItems.length - 1} />
            ))}
          </SectionCard>
        </View>

        <View className="w-full lg:w-1/2">
          <SectionCard title="Academic Information" icon="school-outline">
            {academicItems.map((item, index) => (
              <InfoRow key={item.label} {...item} last={index === academicItems.length - 1} />
            ))}
          </SectionCard>

          <Card size="full" tone="outline">
            <View className="gap-3">
              <View className="flex-row items-center gap-2">
                <Ionicons name="warning-outline" size={18} color="#ef4444" />
                <Text variant="subheading" weight="semibold" className="text-red-600 dark:text-red-400">
                  Account Actions
                </Text>
              </View>
              <View className="h-px bg-slate-200 dark:bg-slate-700" />
              <Pressable
                onPress={async () => {
                  await logout();
                  router.replace('/auth/login' as any);
                }}
                className="flex-row items-center gap-3 rounded-xl bg-red-50 p-4 active:opacity-70 dark:bg-red-900/20">
                <Ionicons name="log-out-outline" size={20} color="#ef4444" />
                <View className="flex-1">
                  <Text variant="label" weight="semibold" className="text-red-600 dark:text-red-400">
                    Sign Out
                  </Text>
                  <Text variant="caption" color="muted">
                    You will be redirected to the login screen.
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color="#ef4444" />
              </Pressable>
            </View>
          </Card>
        </View>
      </View>
    </ScrollView>
  );
}
