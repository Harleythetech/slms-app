jest.mock('@/lib/supabase', () => ({
  isSupabaseConfigured: false,
  supabase: {
    auth: {
      getSession: jest.fn(),
      getUser: jest.fn(),
      onAuthStateChange: jest.fn(() => ({
        data: { subscription: { unsubscribe: jest.fn() } },
      })),
    },
  },
}));

jest.mock('@/lib/api', () => ({
  fetchProfile: jest.fn(),
  signInWithPassword: jest.fn(),
  signOut: jest.fn(),
}));

import { toSessionUser } from '@/components/context/AuthContext';
import type { Profile } from '@/lib/types';

const profile: Profile = {
  id: 'user-1',
  email: 'student@iscp.edu.ph',
  full_name: 'Juan Dela Cruz',
  initials: 'JC',
  role: 'student',
  status: 'active',
  student_no: '2024-00001',
  program: 'BSIT',
  year_level: '1st Year',
  section: 'BSIT-1A',
  department: null,
  phone: '0917 555 0101',
  address: 'Manila',
  birthdate: '2005-04-12',
  gender: 'Male',
  created_at: '2024-10-20T00:00:00Z',
  updated_at: '2024-10-20T00:00:00Z',
};

describe('toSessionUser', () => {
  it('maps a student profile and points at the student portal', () => {
    const session = toSessionUser(profile);

    expect(session).toMatchObject({
      id: 'user-1',
      name: 'Juan Dela Cruz',
      role: 'student',
      initials: 'JC',
      studentNo: '2024-00001',
      homePath: '/student/dashboard',
    });
  });

  it('maps instructors and admins to their own portals', () => {
    expect(toSessionUser({ ...profile, role: 'instructor' }).homePath).toBe('/instructor');
    expect(toSessionUser({ ...profile, role: 'admin' }).homePath).toBe('/admin');
  });

  it('derives initials when the column is blank', () => {
    expect(toSessionUser({ ...profile, initials: '' }).initials).toBe('JU');
  });
});
