import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import * as Linking from 'expo-linking';

import {
  fetchProfile,
  signInWithGoogle as signInWithGoogleApi,
  signInWithPassword,
  signOut as signOutApi,
} from '@/lib/api';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { Profile, Role, SessionUser, UserStatus } from '@/lib/types';

// ─── Helpers ─────────────────────────────────────────────────────────────────

const HOME_PATHS: Record<Role, string> = {
  student: '/student/dashboard',
  instructor: '/instructor',
  admin: '/admin',
};

/** Convert a profiles row into the app's session shape. */
export function toSessionUser(profile: Profile): SessionUser {
  return {
    id: profile.id,
    name: profile.full_name,
    email: profile.email,
    role: profile.role,
    initials: profile.initials || profile.full_name.slice(0, 2).toUpperCase(),
    status: profile.status,
    studentNo: profile.student_no,
    program: profile.program,
    yearLevel: profile.year_level,
    section: profile.section,
    department: profile.department,
    phone: profile.phone,
    address: profile.address,
    birthdate: profile.birthdate,
    gender: profile.gender,
    homePath: HOME_PATHS[profile.role] ?? '/student/dashboard',
  };
}

interface AuthContextValue {
  /** The signed-in, active user, or null. */
  session: SessionUser | null;
  /** True until the persisted Supabase session has been checked. */
  loaded: boolean;
  /** False until EXPO_PUBLIC_SUPABASE_* are configured. */
  configured: boolean;
  login: (email: string, password: string) => Promise<SessionUser>;
  /** Starts the Google OAuth flow and resolves once a profile is available. */
  loginWithGoogle: () => Promise<SessionUser>;
  /**
   * Google sign-up. Reuses the OAuth flow but reports a pending account instead
   * of throwing, so the registration screen can show an approval message.
   */
  registerWithGoogle: () => Promise<GoogleSignUpResult>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

export interface GoogleSignUpResult {
  status: UserStatus;
  /** Present only when the Google account already belongs to an active user. */
  user: SessionUser | null;
}

const AuthContext = createContext<AuthContextValue>({
  session: null,
  loaded: false,
  configured: false,
  login: async () => {
    throw new Error('AuthProvider is not mounted');
  },
  loginWithGoogle: async () => {
    throw new Error('AuthProvider is not mounted');
  },
  registerWithGoogle: async () => {
    throw new Error('AuthProvider is not mounted');
  },
  logout: async () => {},
  refresh: async () => {},
});

// ─── Provider ────────────────────────────────────────────────────────────────

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionUser | null>(null);
  const [loaded, setLoaded] = useState(false);

  const applyUser = useCallback((profile: Profile | null) => {
    if (!profile || profile.status !== 'active') {
      setSession(null);
      return;
    }
    setSession(toSessionUser(profile));
  }, []);

  const loadProfile = useCallback(
    async (userId: string) => {
      try {
        const profile = await fetchProfile(userId);
        applyUser(profile);
      } catch {
        setSession(null);
      }
    },
    [applyUser]
  );

  // Restore the persisted session once, then follow Supabase auth events.
  useEffect(() => {
    let alive = true;

    async function bootstrap() {
      if (!isSupabaseConfigured) {
        if (alive) setLoaded(true);
        return;
      }

      try {
        const { data } = await supabase.auth.getSession();
        if (data.session?.user && alive) {
          await loadProfile(data.session.user.id);
        }
      } catch {
        // Corrupt/expired storage — start signed out.
      } finally {
        if (alive) setLoaded(true);
      }
    }

    bootstrap();

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'SIGNED_OUT' || !nextSession?.user) {
        setSession(null);
        return;
      }

      // Supabase warns against awaiting network calls inside this callback;
      // defer the profile fetch to the next tick.
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        const userId = nextSession.user.id;
        setTimeout(() => {
          void loadProfile(userId);
        }, 0);
      }
    });

    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, [loadProfile]);

  // Password-recovery links come back to the app with tokens in the URL
  // fragment (slms-app://auth/forgot-password#access_token=…). Turn those into
  // a real Supabase session so the reset screen can call updateUser().
  useEffect(() => {
    let alive = true;

    async function handleUrl(url: string | null) {
      if (!url || !isSupabaseConfigured) return;
      const raw = url.includes('#') ? url.split('#')[1] : url.split('?')[1] ?? '';
      const params = new URLSearchParams(raw);
      const accessToken = params.get('access_token');
      const refreshToken = params.get('refresh_token');
      if (!accessToken || !refreshToken) return;

      try {
        await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
      } catch {
        // Expired or malformed link — the user can request a new one.
      }
    }

    void Linking.getInitialURL().then((url) => {
      if (alive) void handleUrl(url);
    });

    const subscription = Linking.addEventListener('url', ({ url }) => {
      void handleUrl(url);
    });

    return () => {
      alive = false;
      subscription.remove();
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { profile } = await signInWithPassword(email, password);
    applyUser(profile);
    return toSessionUser(profile);
  }, [applyUser]);

  /**
   * Completes a Google OAuth flow and loads the linked profile without applying
   * the active-status rule, so callers can distinguish pending from suspended.
   *
   * On the web the browser has already navigated to Google and this promise
   * never resumes; the callback screen completes the sign-in after the
   * redirect. On native the session was set by signInWithGoogleApi, so we can
   * resolve the profile here and route immediately.
   */
  const resolveGoogleProfile = useCallback(async (): Promise<Profile> => {
    await signInWithGoogleApi();

    const { data } = await supabase.auth.getUser();
    if (!data.user) throw new Error('Google sign-in did not return a session');

    try {
      return await fetchProfile(data.user.id);
    } catch {
      await supabase.auth.signOut();
      throw new Error('Your profile is missing. Contact the administrator.');
    }
  }, []);

  const loginWithGoogle = useCallback(async () => {
    const profile = await resolveGoogleProfile();

    if (profile.status !== 'active') {
      await supabase.auth.signOut();
      throw new Error(
        profile.status === 'suspended'
          ? 'This account has been suspended. Contact the administrator.'
          : 'Your application is still awaiting administrator approval.'
      );
    }

    applyUser(profile);
    return toSessionUser(profile);
  }, [applyUser, resolveGoogleProfile]);

  const registerWithGoogle = useCallback(async (): Promise<GoogleSignUpResult> => {
    const profile = await resolveGoogleProfile();

    if (profile.status === 'active') {
      // The Google account already belongs to an approved user: sign them in.
      applyUser(profile);
      return { status: 'active', user: toSessionUser(profile) };
    }

    if (profile.status === 'suspended') {
      await supabase.auth.signOut();
      return { status: 'suspended', user: null };
    }

    // Pending accounts keep their Supabase session so that, once an admin
    // approves them, a reload signs them straight in.
    return { status: 'pending', user: null };
  }, [applyUser, resolveGoogleProfile]);

  const logout = useCallback(async () => {
    setSession(null);
    try {
      await signOutApi();
    } catch {
      // Already signed out locally; nothing else to do.
    }
  }, []);

  const refresh = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    if (data.user) await loadProfile(data.user.id);
  }, [loadProfile]);

  const value = useMemo(
    () => ({
      session,
      loaded,
      configured: isSupabaseConfigured,
      login,
      loginWithGoogle,
      registerWithGoogle,
      logout,
      refresh,
    }),
    [session, loaded, login, loginWithGoogle, registerWithGoogle, logout, refresh]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// ─── Hook ────────────────────────────────────────────────────────────────────

export function useAuth() {
  return useContext(AuthContext);
}
