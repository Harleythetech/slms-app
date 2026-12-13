import { ScrollView, View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/Text';

export interface LegalSection {
  heading: string;
  paragraphs: string[];
}

export interface LegalDocumentProps {
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
}

/**
 * Shared reader for the Terms of Service and Privacy Policy. Rendered outside
 * the role layouts so the same document is reachable from the login screen and
 * from Settings in every portal.
 */
export function LegalDocument({ title, updated, intro, sections }: LegalDocumentProps) {
  const router = useRouter();

  function goBack() {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/' as any);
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
        <Text variant="subheading" weight="semibold" className="flex-1" numberOfLines={1}>
          {title}
        </Text>
      </View>

      <ScrollView className="flex-1" contentContainerClassName="p-4">
        <View className="w-full max-w-3xl gap-4 self-center">
          <View className="gap-1">
            <Text variant="heading" weight="bold">
              {title}
            </Text>
            <Text variant="caption" color="muted">
              International State College of the Philippines · Last updated {updated}
            </Text>
          </View>

          <Text variant="label" color="muted" className="leading-relaxed">
            {intro}
          </Text>

          {sections.map((section) => (
            <View
              key={section.heading}
              className="gap-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
              <Text variant="subheading" weight="semibold">
                {section.heading}
              </Text>
              {section.paragraphs.map((paragraph, index) => (
                <Text
                  key={`${section.heading}-${index}`}
                  variant="label"
                  color="muted"
                  className="leading-relaxed">
                  {paragraph}
                </Text>
              ))}
            </View>
          ))}

          <Text variant="caption" color="muted" className="pb-4 text-center leading-relaxed">
            Questions about this document? Contact the ISCP ICT Office at support@iscp.edu.ph.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
