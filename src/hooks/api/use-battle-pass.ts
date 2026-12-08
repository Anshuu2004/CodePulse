import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, extractData, type ApiResponse } from '@/lib/api-client';

export const BATTLE_PASS_QUERY_KEY = ['battle-pass'] as const;

export type BattlePassTrack = 'FREE' | 'ELITE';

export type BattlePassXpSource =
  | 'DAILY_CHALLENGE'
  | 'BATTLE_VICTORY'
  | 'CODE_REVIEW'
  | 'NSOC_PR_MERGE';

export interface BattlePassRewardSpec {
  tier: number;
  track: BattlePassTrack;
  cosmeticCode: string;
  category: string;
  label: string;
  rarity: 'COMMON' | 'RARE' | 'EPIC' | 'MYTHIC';
}

export interface BattlePassQuestState {
  questId: string;
  title: string;
  source: BattlePassXpSource;
  targetCount: number;
  xpReward: number;
  progress: number;
  completed: boolean;
}

export interface BattlePassSnapshot {
  userId: string;
  seasonNumber: number;
  seasonTitle: string;
  totalXp: number;
  currentTier: number;
  maxTier: number;
  xpForCurrentTier: number;
  xpForNextTier: number;
  isEliteUnlocked: boolean;
  claimedFree: number[];
  claimedElite: number[];
  quests: BattlePassQuestState[];
  inventory: BattlePassRewardSpec[];
}

function unwrapPayload<T>(response: { data: ApiResponse<T> | T }): T {
  const raw = response.data as ApiResponse<T> | T;
  if (raw && typeof raw === 'object' && 'success' in raw && 'data' in raw) {
    return extractData<T>({ data: raw as ApiResponse<T> });
  }
  return raw as T;
}

export function computeTierFromXp(totalXp: number): number {
  const safeXp = Math.max(0, Math.floor(totalXp));
  let tier = 1;
  for (let t = 2; t <= 50; t++) {
    const n = t - 1;
    const req = Math.round(n * 500 + 12.5 * n * (n - 1));
    if (safeXp >= req) {
      tier = t;
    } else {
      break;
    }
  }
  return tier;
}

export function useBattlePassQuery(userId: string, seasonNumber = 1, enabled = true) {
  return useQuery({
    queryKey: [...BATTLE_PASS_QUERY_KEY, userId, seasonNumber],
    enabled,
    queryFn: async (): Promise<BattlePassSnapshot> => {
      const response = await apiClient.get<
        ApiResponse<BattlePassSnapshot> | BattlePassSnapshot
      >('/battle-pass', {
        params: { userId, season: seasonNumber },
      });
      return unwrapPayload<BattlePassSnapshot>(response);
    },
    retry: false,
  });
}

export function useRecordBattlePassXpMutation(userId: string, seasonNumber = 1) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: {
      source: BattlePassXpSource;
      count?: number;
      questXpReward?: number;
    }): Promise<{ snapshot: BattlePassSnapshot }> => {
      const response = await apiClient.post<
        ApiResponse<{ snapshot: BattlePassSnapshot }> | { snapshot: BattlePassSnapshot }
      >('/battle-pass/xp', {
        userId,
        source: params.source,
        count: params.count ?? 1,
        seasonNumber,
      });
      return unwrapPayload<{ snapshot: BattlePassSnapshot }>(response);
    },
    onMutate: async (params) => {
      const queryKey = [...BATTLE_PASS_QUERY_KEY, userId, seasonNumber];
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<BattlePassSnapshot>(queryKey);

      if (previous) {
        const XP_BY_SOURCE: Record<BattlePassXpSource, number> = {
          DAILY_CHALLENGE: 250,
          BATTLE_VICTORY: 400,
          CODE_REVIEW: 300,
          NSOC_PR_MERGE: 750,
        };
        const count = params.count ?? 1;
        let bonusXp = 0;
        const nextQuests = previous.quests.map((q) => {
          if (q.source !== params.source || q.completed) return q;
          const nextProgress = Math.min(q.targetCount, q.progress + count);
          const completed = nextProgress >= q.targetCount;
          if (completed) bonusXp += q.xpReward;
          return { ...q, progress: nextProgress, completed };
        });
        const nextXp =
          previous.totalXp + XP_BY_SOURCE[params.source] * count + bonusXp;
        queryClient.setQueryData<BattlePassSnapshot>(queryKey, {
          ...previous,
          totalXp: nextXp,
          currentTier: computeTierFromXp(nextXp),
          quests: nextQuests,
        });
      }

      return { previous };
    },
    onSuccess: (result) => {
      if (result?.snapshot) {
        queryClient.setQueryData(
          [...BATTLE_PASS_QUERY_KEY, userId, seasonNumber],
          result.snapshot,
        );
      }
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(
          [...BATTLE_PASS_QUERY_KEY, userId, seasonNumber],
          context.previous,
        );
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: BATTLE_PASS_QUERY_KEY });
    },
  });
}

export function useClaimBattlePassRewardMutation(userId: string, seasonNumber = 1) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: {
      tier: number;
      track: BattlePassTrack;
      rewardSpec: { category: string; label: string; rarity: 'COMMON' | 'RARE' | 'EPIC' | 'MYTHIC'; code: string };
    }): Promise<{ snapshot: BattlePassSnapshot; claimedReward: BattlePassRewardSpec }> => {
      const response = await apiClient.post<
        | ApiResponse<{ snapshot: BattlePassSnapshot; claimedReward: BattlePassRewardSpec }>
        | { snapshot: BattlePassSnapshot; claimedReward: BattlePassRewardSpec }
      >('/battle-pass/claim', {
        userId,
        tier: params.tier,
        track: params.track,
        seasonNumber,
      });
      return unwrapPayload<{ snapshot: BattlePassSnapshot; claimedReward: BattlePassRewardSpec }>(response);
    },
    onMutate: async (params) => {
      const queryKey = [...BATTLE_PASS_QUERY_KEY, userId, seasonNumber];
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<BattlePassSnapshot>(queryKey);

      if (previous) {
        const nextClaimedFree =
          params.track === 'FREE' && !previous.claimedFree.includes(params.tier)
            ? [...previous.claimedFree, params.tier]
            : previous.claimedFree;
        const nextClaimedElite =
          params.track === 'ELITE' && !previous.claimedElite.includes(params.tier)
            ? [...previous.claimedElite, params.tier]
            : previous.claimedElite;
        const hasItem = previous.inventory.some(
          (i) => i.cosmeticCode === params.rewardSpec.code,
        );
        const nextInventory: BattlePassRewardSpec[] = hasItem
          ? previous.inventory
          : [
              ...previous.inventory,
              {
                tier: params.tier,
                track: params.track,
                cosmeticCode: params.rewardSpec.code,
                category: params.rewardSpec.category,
                label: params.rewardSpec.label,
                rarity: params.rewardSpec.rarity,
              },
            ];

        queryClient.setQueryData<BattlePassSnapshot>(queryKey, {
          ...previous,
          claimedFree: nextClaimedFree,
          claimedElite: nextClaimedElite,
          inventory: nextInventory,
        });
      }

      return { previous };
    },
    onSuccess: (result) => {
      if (result?.snapshot) {
        queryClient.setQueryData(
          [...BATTLE_PASS_QUERY_KEY, userId, seasonNumber],
          result.snapshot,
        );
      }
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(
          [...BATTLE_PASS_QUERY_KEY, userId, seasonNumber],
          context.previous,
        );
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: BATTLE_PASS_QUERY_KEY });
    },
  });
}

export function useToggleBattlePassEliteMutation(userId: string, seasonNumber = 1) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (isEliteUnlocked: boolean): Promise<BattlePassSnapshot> => {
      const response = await apiClient.patch<
        ApiResponse<BattlePassSnapshot> | BattlePassSnapshot
      >('/battle-pass/elite', {
        userId,
        isEliteUnlocked,
        seasonNumber,
      });
      return unwrapPayload<BattlePassSnapshot>(response);
    },
    onMutate: async (isEliteUnlocked) => {
      const queryKey = [...BATTLE_PASS_QUERY_KEY, userId, seasonNumber];
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<BattlePassSnapshot>(queryKey);
      if (previous) {
        queryClient.setQueryData<BattlePassSnapshot>(queryKey, {
          ...previous,
          isEliteUnlocked,
        });
      }
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(
          [...BATTLE_PASS_QUERY_KEY, userId, seasonNumber],
          context.previous,
        );
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: BATTLE_PASS_QUERY_KEY });
    },
  });
}
