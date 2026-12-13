import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Device-local settings. These are UI preferences, not academic records, so
 * they live in AsyncStorage (localStorage on web) instead of Postgres: they
 * survive reloads, tab switches and offline sessions without a round-trip.
 */

export interface NotificationPrefs {
  /** Master switch: no alerts are delivered while this is off. */
  pushEnabled: boolean;
  /** Student: grade posted. Instructor: new submission. Admin: system events. */
  gradeAlerts: boolean;
  /** Reminders before an assessment is due. */
  deadlineAlerts: boolean;
  /** Institutional announcements. */
  announcements: boolean;
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  pushEnabled: true,
  gradeAlerts: true,
  deadlineAlerts: true,
  announcements: false,
};

/** Keyed per account so two users on one device do not share toggles. */
function storageKey(userId: string): string {
  return `@slms_notifications:${userId}`;
}

/** Coerce unknown JSON into a complete preference set (forward compatible). */
function normalize(raw: unknown): NotificationPrefs {
  const saved = (raw ?? {}) as Partial<NotificationPrefs>;
  const bool = (value: unknown, fallback: boolean): boolean =>
    typeof value === 'boolean' ? value : fallback;

  return {
    pushEnabled: bool(saved.pushEnabled, DEFAULT_NOTIFICATION_PREFS.pushEnabled),
    gradeAlerts: bool(saved.gradeAlerts, DEFAULT_NOTIFICATION_PREFS.gradeAlerts),
    deadlineAlerts: bool(saved.deadlineAlerts, DEFAULT_NOTIFICATION_PREFS.deadlineAlerts),
    announcements: bool(saved.announcements, DEFAULT_NOTIFICATION_PREFS.announcements),
  };
}

export async function loadNotificationPrefs(userId: string): Promise<NotificationPrefs> {
  try {
    const raw = await AsyncStorage.getItem(storageKey(userId));
    if (!raw) return DEFAULT_NOTIFICATION_PREFS;
    return normalize(JSON.parse(raw));
  } catch {
    // Unreadable or corrupt entry — fall back to defaults.
    return DEFAULT_NOTIFICATION_PREFS;
  }
}

export async function saveNotificationPrefs(
  userId: string,
  prefs: NotificationPrefs
): Promise<void> {
  try {
    await AsyncStorage.setItem(storageKey(userId), JSON.stringify(prefs));
  } catch {
    // Storage can be unavailable (private mode, quota). The in-memory state
    // still reflects the change for this session.
  }
}
