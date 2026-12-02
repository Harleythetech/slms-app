import { ActivityIndicator, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '@/components/ui/Text';
import { Card } from '@/components/ui/card';

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <View className="items-center justify-center gap-3 py-16">
      <ActivityIndicator size="large" color="#1d4ed8" />
      <Text variant="caption" color="muted">
        {label}
      </Text>
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  return (
    <Card size="full" tone="outline">
      <View className="items-center gap-3 py-8">
        <Ionicons name="cloud-offline-outline" size={40} color="#ef4444" />
        <Text variant="subheading" weight="semibold">
          Could not load data
        </Text>
        <Text variant="caption" color="muted" className="max-w-md text-center">
          {error.message}
        </Text>
        {onRetry && (
          <Pressable
            onPress={onRetry}
            accessibilityRole="button"
            className="mt-1 flex-row items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 active:opacity-80">
            <Ionicons name="refresh" size={14} color="#fff" />
            <Text variant="label" weight="semibold" color="white">
              Try again
            </Text>
          </Pressable>
        )}
      </View>
    </Card>
  );
}

export function EmptyState({
  title,
  description,
  icon = 'file-tray-outline',
}: {
  title: string;
  description?: string;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  return (
    <View className="items-center gap-2 py-10">
      <Ionicons name={icon} size={32} color="#94a3b8" />
      <Text variant="label" weight="semibold">
        {title}
      </Text>
      {description && (
        <Text variant="caption" color="muted" className="text-center">
          {description}
        </Text>
      )}
    </View>
  );
}
