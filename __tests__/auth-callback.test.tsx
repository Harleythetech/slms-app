// Regression test for the blank-screen OAuth callback: the success path used to
// index the outcome table with 'checking' and crash before redirecting.
var mockRouter = {
  replace: jest.fn(),
  push: jest.fn(),
  back: jest.fn(),
  canGoBack: () => false,
};

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
}));

jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    SafeAreaView: ({ children }: { children?: unknown }) =>
      React.createElement(View, null, children),
  };
});

jest.mock('@/components/context/AuthContext', () => ({
  useAuth: jest.fn(),
}));

jest.mock('@/lib/api', () => ({
  getCurrentProfile: jest.fn(),
}));

import { render, waitFor } from '@testing-library/react-native';

import AuthCallback from '@/app/auth/callback';
import { useAuth } from '@/components/context/AuthContext';
import { getCurrentProfile } from '@/lib/api';

const mockedAuth = useAuth as jest.Mock;
const mockedProfile = getCurrentProfile as jest.Mock;

const session = {
  id: 'user-1',
  homePath: '/student/dashboard',
};

describe('AuthCallback', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedAuth.mockReturnValue({ session: null, loaded: true, configured: true });
  });

  it('shows a loading state and redirects an active session without crashing', async () => {
    mockedAuth.mockReturnValue({ session, loaded: true, configured: true });

    const { getByText } = render(<AuthCallback />);

    expect(getByText('Finishing sign-in…')).toBeTruthy();
    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith('/student/dashboard')
    );
  });

  it('explains a pending account instead of leaving a blank page', async () => {
    mockedProfile.mockResolvedValue({ id: 'user-1', status: 'pending' });

    const { findByText } = render(<AuthCallback />);

    expect(await findByText('Registration received')).toBeTruthy();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it('falls back to a missing-profile message when no profile can be loaded', async () => {
    mockedProfile.mockResolvedValue(null);

    const { findByText } = render(<AuthCallback />);

    expect(await findByText('Could not finish signing in')).toBeTruthy();
  });
});
