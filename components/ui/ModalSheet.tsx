import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '@/components/ui/Text';

/** Simple centred modal used by the admin create forms. */
export function ModalSheet({
  visible,
  title,
  subtitle,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onClose}>
      <Pressable className="flex-1 items-center justify-center bg-black/60 p-4" onPress={onClose}>
        <Pressable
          onPress={() => {}}
          className="max-h-[90%] w-full max-w-lg rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
          <View className="flex-row items-start justify-between gap-3 border-b border-slate-200 p-5 dark:border-slate-700">
            <View className="flex-1 gap-0.5">
              <Text variant="subheading" weight="bold">
                {title}
              </Text>
              {subtitle && (
                <Text variant="caption" color="muted">
                  {subtitle}
                </Text>
              )}
            </View>
            <Pressable
              onPress={onClose}
              accessibilityLabel="Close"
              className="h-8 w-8 items-center justify-center rounded-full bg-slate-100 active:opacity-70 dark:bg-slate-800">
              <Ionicons name="close" size={18} color="#64748b" />
            </Pressable>
          </View>
          <ScrollView
            contentContainerClassName="gap-4 p-5"
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag">
            {children}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
