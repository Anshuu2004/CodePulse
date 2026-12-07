import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import ProfilePage, { buildPersonaInputsFromDeveloper } from './page';

const mockUserState: {
  data: { username: string } | undefined;
  isLoading: boolean;
} = {
  data: undefined,
  isLoading: false,
};

vi.mock('@/hooks/api/use-auth', () => ({
  useCurrentUser: () => mockUserState,
}));

describe('ProfilePage authenticated telemetry (#7420)', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    mockUserState.data = { username: 'ada-lovelace' };
    mockUserState.isLoading = false;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('loads authenticated developer stats instead of hardcoded Itssonia7 profile', async () => {
    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        username: 'ada-lovelace',
        topLanguages: [
          { name: 'TypeScript', count: 140 },
          { name: 'Rust', count: 80 },
        ],
        stats: {
          totalCommits: 910,
          streak: 42,
          totalReviews: 95,
        },
        habit: {
          peakHour: 23,
        },
      }),
    }) as unknown as typeof fetch;

    render(<ProfilePage />);

    await waitFor(() => {
      expect(screen.getByTestId('developer-persona-card')).toBeInTheDocument();
    });
    expect(screen.getByText(/@ada-lovelace/)).toBeInTheDocument();
    expect(screen.queryByText(/Itssonia7/)).toBeNull();
    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/api/github/developer?username=ada-lovelace',
    );
  });

  it('shows sign-in empty state when unauthenticated', () => {
    mockUserState.data = undefined;
    mockUserState.isLoading = false;

    render(<ProfilePage />);

    expect(screen.getByTestId('profile-empty-auth')).toBeInTheDocument();
  });

  it('shows loading indicator while currentUser query resolves', () => {
    mockUserState.data = undefined;
    mockUserState.isLoading = true;

    render(<ProfilePage />);

    expect(screen.getByTestId('profile-loading')).toBeInTheDocument();
  });

  it('normalizes developer API stats cleanly for classifyDeveloperPersona', () => {
    const inputs = buildPersonaInputsFromDeveloper({
      topLanguages: [{ name: 'Go', count: 25 }],
      stats: { totalCommits: 300, streak: 15, totalReviews: 40 },
    });
    expect(inputs.stats.totalCommits).toBe(300);
    expect(inputs.stats.currentStreakDays).toBe(15);
    expect(inputs.stats.prReviewsCount).toBe(40);
    expect(inputs.stats.languages.Go).toBe(25);
  });
});
