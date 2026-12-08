import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, extractData, type ApiResponse } from '@/lib/api-client';
import type { BountyItem } from '@/components/bounties/bounty-escrow-drawer';

export const BOUNTIES_QUERY_KEY = ['bounties'] as const;

export type BountyStatusFilter = 'ALL' | 'OPEN' | 'CLAIMED';

export interface CreateBountyInput {
  repoName: string;
  issueNumber: number;
  issueTitle: string;
  xpReward: number;
  tags: string[];
  escrowTxHash: string;
  sponsorUsername: string;
  issueUrl?: string;
}

export interface ClaimBountyInput {
  bountyId: string;
  prUrl: string;
  txHash: string;
  claimantUsername: string;
}

const GITHUB_URL_PATTERN =
  /^https:\/\/(www\.)?github\.com\/[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+(\/(issues|pull)\/\d+)?([/?#].*)?$/i;

export function buildSafeGithubIssueUrl(
  repoName: string,
  issueNumber: number,
  candidateUrl?: string,
): string {
  const trimmed = candidateUrl?.trim();
  if (trimmed && GITHUB_URL_PATTERN.test(trimmed)) {
    return trimmed;
  }
  const cleanRepo = repoName.replace(/^\/+|\/+$/g, '');
  if (/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(cleanRepo) && issueNumber > 0) {
    return `https://github.com/${cleanRepo}/issues/${issueNumber}`;
  }
  return 'https://github.com';
}

export function isSafeGithubUrl(url?: string): url is string {
  return Boolean(url && GITHUB_URL_PATTERN.test(url.trim()));
}

function unwrapPayload<T>(response: { data: ApiResponse<T> | T }): T {
  const raw = response.data as ApiResponse<T> | T;
  if (raw && typeof raw === 'object' && 'success' in raw && 'data' in raw) {
    return extractData<T>({ data: raw as ApiResponse<T> });
  }
  return raw as T;
}

function normalizeBounty(raw: Partial<BountyItem>): BountyItem {
  const repoName = raw.repoName || 'unknown/repo';
  const issueNumber = Number(raw.issueNumber || 0);
  const status: BountyItem['status'] =
    raw.status === 'CLAIMED' || raw.status === 'RELEASED' ? raw.status : 'OPEN';

  return {
    id: String(raw.id || ''),
    repoName,
    issueNumber,
    issueTitle: raw.issueTitle || `Issue #${issueNumber}`,
    issueUrl: buildSafeGithubIssueUrl(repoName, issueNumber, raw.issueUrl),
    xpReward: Number(raw.xpReward || 0),
    sponsorUsername: raw.sponsorUsername || 'community',
    status,
    tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
    escrowTxHash: raw.escrowTxHash,
    claimantUsername: raw.claimantUsername,
    claimPrUrl: raw.claimPrUrl,
  };
}

export function useBountiesQuery(status: BountyStatusFilter = 'ALL') {
  return useQuery({
    queryKey: [...BOUNTIES_QUERY_KEY, status],
    queryFn: async (): Promise<BountyItem[]> => {
      const response = await apiClient.get<ApiResponse<BountyItem[]> | BountyItem[]>(
        '/bounties',
        status !== 'ALL' ? { params: { status } } : undefined,
      );
      const data = unwrapPayload<BountyItem[]>(response);
      return Array.isArray(data) ? data.map(normalizeBounty) : [];
    },
    retry: false,
  });
}

export function useCreateBountyMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateBountyInput): Promise<BountyItem> => {
      const payload = {
        ...input,
        issueUrl: buildSafeGithubIssueUrl(
          input.repoName,
          input.issueNumber,
          input.issueUrl,
        ),
      };
      const response = await apiClient.post<ApiResponse<BountyItem> | BountyItem>(
        '/bounties',
        payload,
      );
      return normalizeBounty(unwrapPayload<BountyItem>(response));
    },
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: BOUNTIES_QUERY_KEY });
      const previous = queryClient.getQueryData<BountyItem[]>([
        ...BOUNTIES_QUERY_KEY,
        'ALL',
      ]);
      const optimistic: BountyItem = {
        id: `temp_${Date.now()}`,
        repoName: input.repoName,
        issueNumber: input.issueNumber,
        issueTitle: input.issueTitle,
        issueUrl: buildSafeGithubIssueUrl(
          input.repoName,
          input.issueNumber,
          input.issueUrl,
        ),
        xpReward: input.xpReward,
        sponsorUsername: input.sponsorUsername,
        status: 'OPEN',
        tags: input.tags,
        escrowTxHash: input.escrowTxHash,
      };
      queryClient.setQueryData<BountyItem[]>(
        [...BOUNTIES_QUERY_KEY, 'ALL'],
        (old) => [optimistic, ...(old ?? [])],
      );
      return { previous };
    },
    onError: (_err, _input, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData([...BOUNTIES_QUERY_KEY, 'ALL'], context.previous);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: BOUNTIES_QUERY_KEY });
    },
  });
}

export function useClaimBountyMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: ClaimBountyInput): Promise<BountyItem> => {
      const response = await apiClient.post<ApiResponse<BountyItem> | BountyItem>(
        `/bounties/${encodeURIComponent(input.bountyId)}/claim`,
        {
          prUrl: input.prUrl,
          txHash: input.txHash,
          claimantUsername: input.claimantUsername,
        },
      );
      return normalizeBounty(unwrapPayload<BountyItem>(response));
    },
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: BOUNTIES_QUERY_KEY });
      const previous = queryClient.getQueryData<BountyItem[]>([
        ...BOUNTIES_QUERY_KEY,
        'ALL',
      ]);
      queryClient.setQueryData<BountyItem[]>(
        [...BOUNTIES_QUERY_KEY, 'ALL'],
        (old) =>
          (old ?? []).map((item) =>
            item.id === input.bountyId
              ? {
                  ...item,
                  status: 'CLAIMED',
                  claimPrUrl: input.prUrl,
                  escrowTxHash: input.txHash,
                  claimantUsername: input.claimantUsername,
                }
              : item,
          ),
      );
      return { previous };
    },
    onError: (_err, _input, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData([...BOUNTIES_QUERY_KEY, 'ALL'], context.previous);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: BOUNTIES_QUERY_KEY });
    },
  });
}
