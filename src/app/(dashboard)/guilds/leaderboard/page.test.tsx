import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import GuildLeaderboardPage from './page';
import { apiClient } from '@/lib/api-client';

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('@/components/guilds/territory-map', () => ({
  TerritoryMap: ({ userGuildTag }: { userGuildTag?: string }) => (
    <div data-testid="territory-map-stub">{userGuildTag || 'NONE'}</div>
  ),
}));

vi.mock('@/components/ui/back-to-top', () => ({
  BackToTop: () => null,
}));

vi.mock('@/lib/api-client', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
  extractData: <T,>(res: { data: { data: T } }) => res.data.data,
}));

const MOCK_CLANS = [
  {
    rank: 1,
    id: 'guild_1',
    name: 'ZeroCopy Guild',
    tag: 'ZERO',
    totalXp: 21500,
    level: 9,
    members: 20,
    winRate: '88%',
    score: 'Top 50%',
  },
  {
    rank: 2,
    id: 'guild_2',
    name: 'Compiler Architects',
    tag: 'LLVM',
    totalXp: 17200,
    level: 7,
    members: 16,
    winRate: '85%',
    score: 'Top 100%',
  },
];

const MOCK_MATCHUP = {
  id: 'match-live',
  category: 'Weekly Season Velocity',
  endsIn: 'Live Season',
  guild1: { name: 'ZeroCopy Guild', tag: 'ZERO', score: 21500, members: 20 },
  guild2: { name: 'Compiler Architects', tag: 'LLVM', score: 17200, members: 16 },
};

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <GuildLeaderboardPage />
    </QueryClientProvider>,
  );
}

describe('GuildLeaderboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.get).mockImplementation((url: string) => {
      if (url === '/guilds/leaderboard') {
        return Promise.resolve({ data: { success: true, data: MOCK_CLANS } }) as never;
      }
      if (url === '/guilds/matchups/featured') {
        return Promise.resolve({ data: { success: true, data: MOCK_MATCHUP } }) as never;
      }
      return Promise.resolve({ data: { success: true, data: null } }) as never;
    });
  });

  it('fetches live clan rankings and featured matchup from Guilds API', async () => {
    renderPage();

    expect(await screen.findByTestId('guild-row-ZERO')).toBeInTheDocument();
    expect(screen.getByTestId('guild-row-LLVM')).toBeInTheDocument();
    expect(screen.getByTestId('territory-map-stub')).toHaveTextContent('ZERO');
    expect(apiClient.get).toHaveBeenCalledWith('/guilds/leaderboard', { params: { limit: 20 } });
    expect(apiClient.get).toHaveBeenCalledWith('/guilds/matchups/featured');
  });

  it('filters persisted guild leaderboard rows by search input', async () => {
    renderPage();
    await screen.findByTestId('guild-row-ZERO');

    fireEvent.change(screen.getByTestId('guilds-search-input'), {
      target: { value: 'Compiler' },
    });

    expect(screen.queryByTestId('guild-row-ZERO')).not.toBeInTheDocument();
    expect(screen.getByTestId('guild-row-LLVM')).toBeInTheDocument();
  });

  it('renders error banner and retries on leaderboard failure', async () => {
    vi.mocked(apiClient.get)
      .mockRejectedValueOnce(new Error('API error'))
      .mockResolvedValueOnce({ data: { success: true, data: null } } as never)
      .mockResolvedValueOnce({ data: { success: true, data: MOCK_CLANS } } as never);

    renderPage();

    expect(await screen.findByTestId('guilds-leaderboard-error')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Retry'));

    expect(await screen.findByTestId('guild-row-ZERO')).toBeInTheDocument();
  });
});
