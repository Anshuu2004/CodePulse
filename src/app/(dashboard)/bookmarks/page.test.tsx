import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import BookmarksPage from './page';
import { apiClient } from '@/lib/api-client';

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('@/hooks/api/use-auth', () => ({
  useCurrentUser: () => ({
    data: { id: 'usr_99', username: 'maintainer_dipak' },
    isLoading: false,
  }),
}));

vi.mock('@/lib/api-client', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
  extractData: <T,>(res: { data: { data: T } }) => res.data.data,
}));

const MOCK_BOOKMARKS = [
  {
    id: 'bm_live_1',
    userId: 'usr_99',
    targetType: 'DEVELOPER',
    targetId: 'gaearon',
    title: 'Dan Abramov',
    tags: ['react', 'mentor'],
    notes: 'Great posts on React internals',
  },
  {
    id: 'bm_live_2',
    userId: 'usr_99',
    targetType: 'REPOSITORY',
    targetId: 'nestjs/nest',
    title: 'NestJS Core',
    tags: ['typescript', 'backend'],
    notes: 'Modular NestJS inspiration',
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
      <BookmarksPage />
    </QueryClientProvider>,
  );
}

describe('BookmarksPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.get).mockResolvedValue({
      data: { success: true, data: MOCK_BOOKMARKS },
    } as never);
  });

  it('fetches bookmarks from BookmarksController and switches tabs', async () => {
    renderWithQueryClient();

    expect(await screen.findByTestId('bookmark-card-bm_live_1')).toBeInTheDocument();
    expect(screen.queryByTestId('bookmark-card-bm_live_2')).not.toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith('/bookmarks', {
      params: { userId: 'usr_99' },
    });

    fireEvent.click(screen.getByTestId('tab-repositories'));
    expect(screen.getByTestId('bookmark-card-bm_live_2')).toBeInTheDocument();
  });

  it('creates a new bookmark via POST /bookmarks', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          id: 'bm_live_3',
          userId: 'usr_99',
          targetType: 'DEVELOPER',
          targetId: 'sindresorhus',
          title: 'Sindre Sorhus',
          tags: ['oss', 'ts'],
          notes: 'Utility packages author',
        },
      },
    } as never);

    renderWithQueryClient();
    await screen.findByTestId('bookmark-card-bm_live_1');

    fireEvent.click(screen.getByTestId('toggle-add-bookmark-btn'));
    fireEvent.change(screen.getByTestId('bookmark-target-input'), {
      target: { value: 'sindresorhus' },
    });
    fireEvent.change(screen.getByTestId('bookmark-title-input'), {
      target: { value: 'Sindre Sorhus' },
    });
    fireEvent.change(screen.getByTestId('bookmark-tags-input'), {
      target: { value: 'oss, ts' },
    });
    fireEvent.change(screen.getByTestId('bookmark-notes-input'), {
      target: { value: 'Utility packages author' },
    });

    fireEvent.click(screen.getByTestId('submit-bookmark-btn'));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/bookmarks', {
        userId: 'usr_99',
        targetType: 'DEVELOPER',
        targetId: 'sindresorhus',
        title: 'Sindre Sorhus',
        tags: ['oss', 'ts'],
        notes: 'Utility packages author',
      });
    });
  });

  it('updates notes via PATCH /bookmarks/:id/notes and deletes via DELETE /bookmarks/:id', async () => {
    vi.mocked(apiClient.patch).mockResolvedValueOnce({
      data: {
        success: true,
        data: { ...MOCK_BOOKMARKS[0], notes: 'Updated note text' },
      },
    } as never);
    vi.mocked(apiClient.delete).mockResolvedValueOnce({
      data: { success: true, data: { success: true } },
    } as never);

    renderWithQueryClient();
    await screen.findByTestId('bookmark-card-bm_live_1');

    fireEvent.click(screen.getByTestId('edit-bookmark-note-bm_live_1'));
    fireEvent.change(screen.getByTestId('note-editor-input-bm_live_1'), {
      target: { value: 'Updated note text' },
    });
    fireEvent.click(screen.getByTestId('save-note-btn-bm_live_1'));

    await waitFor(() => {
      expect(apiClient.patch).toHaveBeenCalledWith('/bookmarks/bm_live_1/notes', {
        notes: 'Updated note text',
      });
    });

    fireEvent.click(screen.getByTestId('delete-bookmark-btn-bm_live_1'));

    await waitFor(() => {
      expect(apiClient.delete).toHaveBeenCalledWith('/bookmarks/bm_live_1');
    });
  });

  it('renders error retry state when GET /bookmarks fails', async () => {
    vi.mocked(apiClient.get)
      .mockRejectedValueOnce(new Error('Backend down'))
      .mockResolvedValueOnce({
        data: { success: true, data: MOCK_BOOKMARKS },
      } as never);

    renderWithQueryClient();

    expect(await screen.findByTestId('bookmarks-error-state')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Retry'));

    expect(await screen.findByTestId('bookmark-card-bm_live_1')).toBeInTheDocument();
  });
});
