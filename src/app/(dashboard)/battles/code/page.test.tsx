import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import CodeArenaPage from './page';
import { apiClient } from '@/lib/api-client';

const mockPush = vi.fn();
let mockParams = new URLSearchParams();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => mockParams,
}));

vi.mock('@/lib/api-client', () => ({
  apiClient: {
    get: vi.fn(),
  },
  extractData: <T,>(res: { data?: T } | T): T =>
    res && typeof res === 'object' && 'data' in res && res.data !== undefined
      ? res.data
      : (res as T),
}));

vi.mock('@/components/battles/code-arena-editor', () => ({
  CodeArenaEditor: ({
    problemTitle,
    problemDescription,
    difficulty,
    category,
  }: {
    problemTitle: string;
    problemDescription: string;
    difficulty?: string;
    category?: string;
  }) => (
    <div data-testid="mock-code-arena-editor">
      <h1>{problemTitle}</h1>
      <p>{problemDescription}</p>
      <span data-testid="editor-difficulty">{difficulty}</span>
      <span data-testid="editor-category">{category}</span>
    </div>
  ),
}));

describe('CodeArenaPage dynamic challenge resolution', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockParams = new URLSearchParams();
  });

  it('loads dynamic challenge spec from Challenges API when challengeId is present', async () => {
    mockParams = new URLSearchParams('challengeId=binary-search-rotated');
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        id: 'binary-search-rotated',
        title: 'Search in Rotated Sorted Array',
        description: 'Return target index in O(log n) runtime.',
        difficulty: 'HARD',
        category: 'Binary Search',
        starterCode: 'function search(nums, target) { return -1; }',
      },
    });

    render(<CodeArenaPage />);

    await waitFor(() => {
      expect(screen.getByText('Search in Rotated Sorted Array')).toBeInTheDocument();
    });
    expect(apiClient.get).toHaveBeenCalledWith(
      '/challenges/author/problems/binary-search-rotated',
    );
    expect(screen.getByTestId('editor-difficulty')).toHaveTextContent('HARD');
    expect(screen.getByTestId('editor-category')).toHaveTextContent('Binary Search');
  });

  it('loads embedded challenge prompt when battleId is provided', async () => {
    mockParams = new URLSearchParams('battleId=room-42');
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        id: 'room-42',
        challenge: {
          id: 'merge-intervals',
          title: 'Merge Overlapping Intervals',
          description: 'Combine all overlapping intervals cleanly.',
          difficulty: 'MEDIUM',
          category: 'Intervals',
        },
      },
    });

    render(<CodeArenaPage />);

    await waitFor(() => {
      expect(screen.getByText('Merge Overlapping Intervals')).toBeInTheDocument();
    });
    expect(apiClient.get).toHaveBeenCalledWith('/battles/room-42');
  });

  it('falls back to catalog challenge when backend challenge fetch fails', async () => {
    mockParams = new URLSearchParams('challengeId=valid-parentheses');
    vi.mocked(apiClient.get).mockRejectedValue(new Error('Network offline'));

    render(<CodeArenaPage />);

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(
        /Unable to load live challenge prompt/i,
      );
    });
    expect(screen.getByRole('heading', { name: 'Valid Parentheses' })).toBeInTheDocument();
  });
});
