import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import BountiesPage from './page';
import { apiClient } from '@/lib/api-client';

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock('@/hooks/api/use-auth', () => ({
  useCurrentUser: () => ({
    data: { id: 'user_1', username: 'maintainer_dipak' },
    isLoading: false,
  }),
}));

vi.mock('@/lib/api-client', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
  extractData: <T,>(res: { data: { data: T } }) => res.data.data,
}));

const MOCK_BOUNTIES = [
  {
    id: 'bty_live_1',
    repoName: 'code-with-abhi-i5/CodePulse',
    issueNumber: 7425,
    issueTitle: 'Wire /bounties board to backend escrow API',
    issueUrl: 'https://github.com/code-with-abhi-i5/CodePulse/issues/7425',
    xpReward: 400,
    sponsorUsername: 'maintainer_one',
    status: 'OPEN',
    tags: ['TypeScript', 'NestJS'],
    escrowTxHash: '0xescrow_live_001',
  },
  {
    id: 'bty_live_2',
    repoName: 'code-with-abhi-i5/CodePulse',
    issueNumber: 7426,
    issueTitle: 'Connect bookmarks page to BookmarksController',
    issueUrl: 'https://github.com/code-with-abhi-i5/CodePulse/issues/7426',
    xpReward: 300,
    sponsorUsername: 'maintainer_two',
    status: 'OPEN',
    tags: ['React'],
    escrowTxHash: '0xescrow_live_002',
  },
];

function renderWithQueryClient() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <BountiesPage />
    </QueryClientProvider>,
  );
}

describe('BountiesPage & BountyEscrowDrawer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.get).mockResolvedValue({
      data: { success: true, data: MOCK_BOUNTIES },
    } as never);
  });

  it('loads and renders persisted bounties from backend escrow API', async () => {
    renderWithQueryClient();

    expect(screen.getByTestId('bounties-page-container')).toBeInTheDocument();
    expect(await screen.findByTestId('bounty-card-bty_live_1')).toBeInTheDocument();
    expect(screen.getByText('+400 XP Bounty')).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith('/bounties', undefined);
  });

  it('filters loaded bounties by search query', async () => {
    renderWithQueryClient();
    await screen.findByTestId('bounty-card-bty_live_1');

    const searchInput = screen.getByTestId('bounties-search-input');
    fireEvent.change(searchInput, { target: { value: 'NestJS' } });

    expect(screen.getByText('Wire /bounties board to backend escrow API')).toBeInTheDocument();
    expect(screen.queryByText('Connect bookmarks page to BookmarksController')).not.toBeInTheDocument();
  });

  it('persists a new bounty pledge through POST /bounties', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          id: 'bty_live_3',
          repoName: 'vercel/next.js',
          issueNumber: 909,
          issueTitle: 'Fix App Router stream cancellation',
          issueUrl: 'https://github.com/vercel/next.js/issues/909',
          xpReward: 1000,
          sponsorUsername: 'maintainer_dipak',
          status: 'OPEN',
          tags: ['Next.js'],
          escrowTxHash: '0xescrow_909',
        },
      },
    } as never);

    renderWithQueryClient();
    await screen.findByTestId('bounty-card-bty_live_1');

    fireEvent.click(screen.getByTestId('open-place-bounty-btn'));
    expect(screen.getByTestId('bounty-escrow-drawer')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('Owner/Repo'), {
      target: { value: 'vercel/next.js' },
    });
    fireEvent.change(screen.getByPlaceholderText('#No'), {
      target: { value: '909' },
    });
    fireEvent.change(screen.getByTestId('pledge-title-input'), {
      target: { value: 'Fix App Router stream cancellation' },
    });
    fireEvent.click(screen.getByText('+1000 XP'));
    fireEvent.change(screen.getByPlaceholderText('Next.js, WebGL, Performance'), {
      target: { value: 'Next.js' },
    });

    fireEvent.click(screen.getByTestId('submit-pledge-btn'));

    await waitFor(
      () => {
        expect(apiClient.post).toHaveBeenCalledWith(
          '/bounties',
          expect.objectContaining({
            repoName: 'vercel/next.js',
            issueNumber: 909,
            xpReward: 1000,
            sponsorUsername: 'maintainer_dipak',
          }),
        );
      },
      { timeout: 3000 },
    );
  });

  it('submits a bounty claim through POST /bounties/:id/claim', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          ...MOCK_BOUNTIES[0],
          status: 'CLAIMED',
          claimPrUrl: 'https://github.com/code-with-abhi-i5/CodePulse/pull/7750',
          claimantUsername: 'maintainer_dipak',
        },
      },
    } as never);

    renderWithQueryClient();
    await screen.findByTestId('bounty-card-bty_live_1');

    fireEvent.click(screen.getByTestId('claim-bounty-btn-bty_live_1'));
    fireEvent.change(screen.getByTestId('claim-pr-url-input'), {
      target: { value: 'https://github.com/code-with-abhi-i5/CodePulse/pull/7750' },
    });
    fireEvent.click(screen.getByTestId('submit-claim-btn'));

    await waitFor(
      () => {
        expect(apiClient.post).toHaveBeenCalledWith(
          '/bounties/bty_live_1/claim',
          expect.objectContaining({
            prUrl: 'https://github.com/code-with-abhi-i5/CodePulse/pull/7750',
            claimantUsername: 'maintainer_dipak',
          }),
        );
      },
      { timeout: 3000 },
    );
  });

  it('renders error banner and retries when API fails', async () => {
    vi.mocked(apiClient.get)
      .mockRejectedValueOnce(new Error('Network offline'))
      .mockResolvedValueOnce({
        data: { success: true, data: MOCK_BOUNTIES },
      } as never);

    renderWithQueryClient();

    expect(await screen.findByTestId('bounties-error-state')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Retry'));

    expect(await screen.findByTestId('bounty-card-bty_live_1')).toBeInTheDocument();
  });
});
