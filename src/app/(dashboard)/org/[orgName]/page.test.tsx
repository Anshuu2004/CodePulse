import React, { Suspense } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import OrgAnalyticsPage from './page';

describe('OrgAnalyticsPage live API wiring (#7421)', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('fetches live metrics for arbitrary orgName instead of static mockOrg', async () => {
    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        name: 'nestjs',
        members: 14,
        repositories: 42,
        monthlyCommits: 890,
        velocityScore: 95,
        topRepos: [
          { name: 'nest', stars: 65000, forks: 7500, velocity: 99, lang: 'TypeScript' },
        ],
        podium: [
          { rank: 1, name: 'kamilmysliwiec', username: 'kamilmysliwiec', score: 3100, commits: 180 },
        ],
      }),
    }) as unknown as typeof fetch;

    await act(async () => {
      render(
        <Suspense fallback={null}>
          <OrgAnalyticsPage params={Promise.resolve({ orgName: 'nestjs' })} />
        </Suspense>,
      );
    });

    await waitFor(() => {
      expect(screen.getByText('nest')).toBeInTheDocument();
    });
    expect(screen.getByText('kamilmysliwiec')).toBeInTheDocument();
    expect(screen.queryByText('core-platform')).toBeNull();
    expect(screen.queryByText('Alex Mercer')).toBeNull();
    expect(globalThis.fetch).toHaveBeenCalledWith('/api/org/nestjs');
  });

  it('displays error alert with retry when organization API fails', async () => {
    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 404,
    }) as unknown as typeof fetch;

    await act(async () => {
      render(
        <Suspense fallback={null}>
          <OrgAnalyticsPage params={Promise.resolve({ orgName: 'missing-org' })} />
        </Suspense>,
      );
    });

    await waitFor(() => {
      expect(screen.getByTestId('org-error')).toHaveTextContent('HTTP 404');
    });
  });
});
