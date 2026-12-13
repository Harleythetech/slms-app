import { useEffect } from 'react';
import { View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/Text';
import { Card } from '@/components/ui/card';
import { LoadingState } from '@/components/ui/QueryState';
import { useAuth } from '@/components/context/AuthContext';

/**
 * Landing point for the Google OAuth redirect. supabase-js reads the session
 * out of the URL, AuthContext loads the profile, and this screen forwards the
 * user to their portal. If no active profile is found, it explains why instead
 * of dropping the user on a blank page.
 */
export default function AuthCallback() {
  const { session, loaded } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loaded && session) {
      router.replace(session.homePath as any);
    }
  }, [loaded, session, router]);

  return (
    <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950" edges={['top', 'bottom']}>
      <View className="flex-1 items-center justify-center p-6">
        {!loaded || session ? (
          <LoadingState label="Finishing sign-in…" />
        ) : (
          <Card size="full" tone="outline">
            <View className="items-center gap-3 py-6">
              <Ionicons name="alert-circle-outline" size={40} color="#d97706" />
              <Text variant="subheading" weight="semibold" className="text-center">
                Could not finish signing in
              </Text>
              <Text variant="caption" color="muted" className="max-w-md text-center">
                No active ISCP profile is linked to this Google account. It may still be awaiting
                administrator approval, or it may have been suspended.
              </Text>
              <Pressable
                onPress={() => router.replace('/auth/login' as any)}
                accessibilityRole="button"
                className="mt-1 flex-row items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 active:opacity-80">
                <Ionicons name="arrow-back" size={14} color="#fff" />
                <Text variant="label" weight="semibold" color="white">
                  Back to login
                </Text>
              </Pressable>
            </View>
          </Card>
        )}
      </View>
    </SafeAreaView>
  );
}
