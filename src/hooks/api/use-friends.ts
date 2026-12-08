import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';

export interface FollowerUser {
  id: string;
  username: string;
  avatar?: string;
}

export interface FollowRelationship {
  followingId?: string;
  followerId?: string;
  following?: FollowerUser;
  follower?: FollowerUser;
}

type FollowListResponse =
  | FollowRelationship[]
  | { data?: FollowRelationship[] };

function unwrapFollowRelationships(payload: FollowListResponse | undefined): FollowRelationship[] {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  return Array.isArray(payload.data) ? payload.data : [];
}

export function useFollowStatus(targetUserId?: string, targetUsername?: string) {
  const queryClient = useQueryClient();
  const followingQueryKey = ['friends', 'following', 'me'] as const;
  const followersQueryKey = ['friends', 'followers', targetUserId || targetUsername] as const;

  const followingQuery = useQuery<FollowRelationship[]>({
    queryKey: followingQueryKey,
    queryFn: async () => {
      try {
        const res = await apiClient.get<FollowListResponse>('/friends/123/following');
        return unwrapFollowRelationships(res.data);
      } catch {
        return [];
      }
    },
    staleTime: 60 * 1000,
  });

  const followersQuery = useQuery<FollowRelationship[]>({
    queryKey: followersQueryKey,
    queryFn: async () => {
      if (!targetUserId && !targetUsername) return [];
      try {
        const id = targetUserId || targetUsername;
        const res = await apiClient.get<FollowListResponse>(`/friends/${id}/followers`);
        return unwrapFollowRelationships(res.data);
      } catch {
        return [];
      }
    },
    enabled: Boolean(targetUserId || targetUsername),
  });

  const isFollowing = Boolean(
    followingQuery.data?.some(
      (f: FollowRelationship) =>
        (targetUserId && (f.followingId === targetUserId || f.following?.id === targetUserId)) ||
        (targetUsername && f.following?.username?.toLowerCase() === targetUsername.toLowerCase()),
    ),
  );

  const followMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiClient.post(`/friends/follow/${id}`);
    },
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: followingQueryKey });
      const previous = queryClient.getQueryData<FollowRelationship[]>(followingQueryKey);

      queryClient.setQueryData<FollowRelationship[]>(
        followingQueryKey,
        (old: FollowRelationship[] = []) => [
          ...old,
          { followingId: id, following: { id, username: targetUsername || '' } },
        ],
      );

      return { previous };
    },
    onError: (_err, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(followingQueryKey, context.previous);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: followingQueryKey });
      void queryClient.invalidateQueries({ queryKey: followersQueryKey });
    },
  });

  const unfollowMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiClient.delete(`/friends/follow/${id}`);
    },
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: followingQueryKey });
      const previous = queryClient.getQueryData<FollowRelationship[]>(followingQueryKey);

      queryClient.setQueryData<FollowRelationship[]>(
        followingQueryKey,
        (old: FollowRelationship[] = []) =>
          old.filter(
            (f: FollowRelationship) => f.followingId !== id && f.following?.id !== id,
          ),
      );

      return { previous };
    },
    onError: (_err, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(followingQueryKey, context.previous);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: followingQueryKey });
      void queryClient.invalidateQueries({ queryKey: followersQueryKey });
    },
  });

  return {
    isFollowing,
    followersCount: followersQuery.data?.length,
    follow: (
      id: string,
      options?: { onSuccess?: () => void; onError?: (err: unknown) => void; onSettled?: () => void },
    ) => followMutation.mutate(id, options),
    unfollow: (
      id: string,
      options?: { onSuccess?: () => void; onError?: (err: unknown) => void; onSettled?: () => void },
    ) => unfollowMutation.mutate(id, options),
    isPending: followMutation.isPending || unfollowMutation.isPending,
  };
}
