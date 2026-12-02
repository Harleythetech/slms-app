import { fireEvent, render, screen } from '@testing-library/react-native';

import { EmptyState, ErrorState, LoadingState } from '@/components/ui/QueryState';

describe('QueryState components', () => {
  it('renders an empty state with title and description', () => {
    render(<EmptyState title="No courses yet" description="Enroll to get started." />);

    expect(screen.getByText('No courses yet')).toBeTruthy();
    expect(screen.getByText('Enroll to get started.')).toBeTruthy();
  });

  it('renders an error state and calls the retry handler', () => {
    const onRetry = jest.fn();
    render(<ErrorState error={new Error('Network unavailable')} onRetry={onRetry} />);

    expect(screen.getByText('Could not load data')).toBeTruthy();
    expect(screen.getByText('Network unavailable')).toBeTruthy();

    fireEvent.press(screen.getByText('Try again'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('renders a loading label', () => {
    render(<LoadingState label="Loading grades…" />);
    expect(screen.getByText('Loading grades…')).toBeTruthy();
  });
});
