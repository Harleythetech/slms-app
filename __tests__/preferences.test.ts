jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  DEFAULT_NOTIFICATION_PREFS,
  loadNotificationPrefs,
  saveNotificationPrefs,
} from '@/lib/preferences';

describe('notification preferences', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('returns the defaults when nothing is stored', async () => {
    await expect(loadNotificationPrefs('user-1')).resolves.toEqual(
      DEFAULT_NOTIFICATION_PREFS
    );
  });

  it('persists every toggle so a reload restores the same values', async () => {
    const saved = {
      pushEnabled: false,
      gradeAlerts: true,
      deadlineAlerts: false,
      announcements: true,
    };

    await saveNotificationPrefs('user-1', saved);

    await expect(loadNotificationPrefs('user-1')).resolves.toEqual(saved);
  });

  it('keeps each account separate on a shared device', async () => {
    await saveNotificationPrefs('user-1', {
      ...DEFAULT_NOTIFICATION_PREFS,
      pushEnabled: false,
    });

    await expect(loadNotificationPrefs('user-2')).resolves.toEqual(
      DEFAULT_NOTIFICATION_PREFS
    );
  });

  it('fills missing or invalid keys from the defaults', async () => {
    await AsyncStorage.setItem(
      '@slms_notifications:user-1',
      JSON.stringify({ pushEnabled: false, gradeAlerts: 'nope' })
    );

    await expect(loadNotificationPrefs('user-1')).resolves.toEqual({
      ...DEFAULT_NOTIFICATION_PREFS,
      pushEnabled: false,
    });
  });

  it('falls back to the defaults when the stored JSON is corrupt', async () => {
    await AsyncStorage.setItem('@slms_notifications:user-1', '{not json');

    await expect(loadNotificationPrefs('user-1')).resolves.toEqual(
      DEFAULT_NOTIFICATION_PREFS
    );
  });
});
