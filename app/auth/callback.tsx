import { useEffect, useState } from 'react';
import { View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/Text';
import { Card } from '@/components/ui/card';
import { LoadingState } from '@/components/ui/QueryState';
import { useAuth } from '@/components/context/AuthContext';
import { getCurrentProfile } from '@/lib/api';

type Outcome = 'checking' | 'pending' | 'suspended' | 'missing';

const OUTCOMES: Record<
  Exclude<Outcome, 'checking'>,
  { icon: keyof typeof Ionicons.glyphMap; color: string; title: string; body: string }
> = {
  pending: {
    icon: 'time-outline',
    color: '#d97706',
    title: 'Registration received',
    body: 'Your Google account is linked. An administrator still has to approve your application before you can sign in.',
  },
  suspended: {
    icon: 'person-remove-outline',
    color: '#ef4444',
    title: 'Account suspended',
    body: 'This account has been suspended. Contact the administrator if you believe this is a mistake.',
  },
  missing: {
    icon: 'alert-circle-outline',
    color: '#d97706',
    title: 'Could not finish signing in',
    body: 'No ISCP profile could be linked to this Google account. Try again or contact the administrator.',
  },
};

/**
 * Landing point for the Google OAuth redirect. supabase-js reads the session
 * out of the URL, AuthContext loads the profile, and this screen forwards the
 * user to their portal. If no active profile is found, it explains the actual
 * reason (pending approval, suspended, or no account) instead of showing a
 * blank page.
 */
export default function AuthCallback() {
  const { session, loaded } = useAuth();
  const router = useRouter();
  const [outcome, setOutcome] = useState<Outcome>('checking');

  useEffect(() => {
    if (!loaded) return;
    if (session) {
      router.replace(session.homePath as any);
      return;
    }

    // No app session: find out whether a profile exists but is inactive. The
    // Supabase session itself may still be present for a pending applicant.
    let alive = true;
    void getCurrentProfile()
      .then((profile) => {
        if (!alive) return;
        if (profile?.status === 'pending') setOutcome('pending');
        else if (profile?.status === 'suspended') setOutcome('suspended');
        else setOutcome('missing');
      })
      .catch(() => {
        if (alive) setOutcome('missing');
      });

    return () => {
      alive = false;
    };
  }, [loaded, session, router]);

  // A signed-in user is redirected by the effect above; show the spinner until
  // that happens. Rendering the outcome card here would index OUTCOMES with
  // 'checking' (undefined) and blank the screen.
  if (!loaded || session || outcome === 'checking') {
    return (
      <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950" edges={['top', 'bottom']}>
        <View className="flex-1 items-center justify-center p-6">
          <LoadingState label="Finishing sign-in…" />
        </View>
      </SafeAreaView>
    );
  }

  const content = OUTCOMES[outcome];

  return (
    <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950" edges={['top', 'bottom']}>
      <View className="flex-1 items-center justify-center p-6">
        <Card size="full" tone="outline">
          <View className="items-center gap-3 py-6">
            <Ionicons name={content.icon} size={40} color={content.color} />
            <Text variant="subheading" weight="semibold" className="text-center">
              {content.title}
            </Text>
            <Text variant="caption" color="muted" className="max-w-md text-center">
              {content.body}
            </Text>
            <Pressable
              onPress={() => router.replace('/auth/login' as any)}
              accessibilityRole="button"
              className="mt-1 flex-row items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 active:opacity-80">
              <Ionicons name="log-in-outline" size={14} color="#fff" />
              <Text variant="label" weight="semibold" color="white">
                Go to sign in
              </Text>
            </Pressable>
          </View>
        </Card>
      </View>
    </SafeAreaView>
  );
}
