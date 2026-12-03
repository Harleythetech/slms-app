import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

/**
 * False when `.env` has not been filled in yet. Screens use this to show a
 * setup notice instead of a stream of network errors.
 */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

// AsyncStorage's web implementation touches `window`, which does not exist
// during Node-based static rendering. Fall back to a no-op store on the server;
// the browser/native runtime uses the real persisted store.
const serverStorage = {
  getItem: async (_key: string) => null,
  setItem: async (_key: string, _value: string) => {},
  removeItem: async (_key: string) => {},
};

// The client is created even when unconfigured so imports never crash; any
// request will surface a readable "fetch failed" error in the UI.
export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-anon-key',
  {
    auth: {
      storage: typeof window === 'undefined' ? serverStorage : AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      // On the web build, supabase-js parses the recovery tokens from the URL
      // hash after the user opens the reset email. Native deep links are
      // handled by the Linking listener in AuthContext instead.
      detectSessionInUrl: Platform.OS === 'web',
    },
  }
);
