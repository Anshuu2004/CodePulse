import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, extractData, type ApiResponse } from '@/lib/api-client';

export const BOOKMARKS_QUERY_KEY = ['bookmarks'] as const;

export type BookmarkTargetType = 'DEVELOPER' | 'REPOSITORY';

export interface BookmarkItem {
  id: string;
  userId: string;
  targetType: BookmarkTargetType;
  targetId: string;
  title: string;
  avatarUrl?: string;
  tags: string[];
  notes?: string;
  createdAt?: string;
}

export interface CreateBookmarkInput {
  userId: string;
  targetType: BookmarkTargetType;
  targetId: string;
  title: string;
  avatarUrl?: string;
  tags: string[];
  notes?: string;
}

export function isSafeAvatarUrl(url?: string): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    return new URL(trimmed).protocol === 'https:';
  } catch {
    return false;
  }
}

function unwrapPayload<T>(response: { data: ApiResponse<T> | T }): T {
  const raw = response.data as ApiResponse<T> | T;
  if (raw && typeof raw === 'object' && 'success' in raw && 'data' in raw) {
    return extractData<T>({ data: raw as ApiResponse<T> });
  }
  return raw as T;
}

function normalizeBookmark(raw: Partial<BookmarkItem>): BookmarkItem {
  return {
    id: String(raw.id || ''),
    userId: String(raw.userId || 'user_default'),
    targetType: raw.targetType === 'REPOSITORY' ? 'REPOSITORY' : 'DEVELOPER',
    targetId: String(raw.targetId || ''),
    title: String(raw.title || raw.targetId || 'Untitled'),
    avatarUrl: isSafeAvatarUrl(raw.avatarUrl) ? raw.avatarUrl : undefined,
    tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
    notes: raw.notes ?? undefined,
    createdAt: raw.createdAt ? String(raw.createdAt) : undefined,
  };
}

export function useBookmarksQuery(userId: string, selectedTag?: string | null) {
  return useQuery({
    queryKey: [...BOOKMARKS_QUERY_KEY, userId, selectedTag ?? null],
    queryFn: async (): Promise<BookmarkItem[]> => {
      const params: Record<string, string> = { userId };
      if (selectedTag) {
        params.tag = selectedTag;
      }
      const response = await apiClient.get<ApiResponse<BookmarkItem[]> | BookmarkItem[]>(
        '/bookmarks',
        { params },
      );
      const data = unwrapPayload<BookmarkItem[]>(response);
      return Array.isArray(data) ? data.map(normalizeBookmark) : [];
    },
    retry: false,
  });
}

export function useCreateBookmarkMutation(userId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateBookmarkInput): Promise<BookmarkItem> => {
      const response = await apiClient.post<ApiResponse<BookmarkItem> | BookmarkItem>(
        '/bookmarks',
        input,
      );
      return normalizeBookmark(unwrapPayload<BookmarkItem>(response));
    },
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: BOOKMARKS_QUERY_KEY });
      const previous = queryClient.getQueryData<BookmarkItem[]>([
        ...BOOKMARKS_QUERY_KEY,
        userId,
        null,
      ]);
      const optimistic: BookmarkItem = {
        id: `temp_${Date.now()}`,
        userId: input.userId,
        targetType: input.targetType,
        targetId: input.targetId,
        title: input.title,
        avatarUrl: isSafeAvatarUrl(input.avatarUrl) ? input.avatarUrl : undefined,
        tags: input.tags,
        notes: input.notes,
      };
      queryClient.setQueryData<BookmarkItem[]>(
        [...BOOKMARKS_QUERY_KEY, userId, null],
        (old) => [optimistic, ...(old ?? [])],
      );
      return { previous };
    },
    onError: (_err, _input, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData(
          [...BOOKMARKS_QUERY_KEY, userId, null],
          context.previous,
        );
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: BOOKMARKS_QUERY_KEY });
    },
  });
}

export function useUpdateBookmarkNotesMutation(userId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, notes }: { id: string; notes: string }): Promise<BookmarkItem> => {
      const response = await apiClient.patch<ApiResponse<BookmarkItem> | BookmarkItem>(
        `/bookmarks/${encodeURIComponent(id)}/notes`,
        { notes },
      );
      return normalizeBookmark(unwrapPayload<BookmarkItem>(response));
    },
    onMutate: async ({ id, notes }) => {
      await queryClient.cancelQueries({ queryKey: BOOKMARKS_QUERY_KEY });
      const previous = queryClient.getQueryData<BookmarkItem[]>([
        ...BOOKMARKS_QUERY_KEY,
        userId,
        null,
      ]);
      queryClient.setQueryData<BookmarkItem[]>(
        [...BOOKMARKS_QUERY_KEY, userId, null],
        (old) =>
          (old ?? []).map((item) => (item.id === id ? { ...item, notes } : item)),
      );
      return { previous };
    },
    onError: (_err, _input, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData(
          [...BOOKMARKS_QUERY_KEY, userId, null],
          context.previous,
        );
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: BOOKMARKS_QUERY_KEY });
    },
  });
}

export function useDeleteBookmarkMutation(userId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      await apiClient.delete(`/bookmarks/${encodeURIComponent(id)}`);
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: BOOKMARKS_QUERY_KEY });
      const previous = queryClient.getQueryData<BookmarkItem[]>([
        ...BOOKMARKS_QUERY_KEY,
        userId,
        null,
      ]);
      queryClient.setQueryData<BookmarkItem[]>(
        [...BOOKMARKS_QUERY_KEY, userId, null],
        (old) => (old ?? []).filter((item) => item.id !== id),
      );
      return { previous };
    },
    onError: (_err, _id, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData(
          [...BOOKMARKS_QUERY_KEY, userId, null],
          context.previous,
        );
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: BOOKMARKS_QUERY_KEY });
    },
  });
}
