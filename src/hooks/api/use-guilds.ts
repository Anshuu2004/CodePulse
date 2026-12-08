import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, extractData, type ApiResponse } from '@/lib/api-client';
import type { GuildCreationData } from '@/components/guilds/guild-create-modal';

export const GUILDS_QUERY_KEY = ['guilds'] as const;

export interface ClanRow {
  id?: string;
  rank: number;
  name: string;
  slug?: string;
  tag: string;
  totalXp: number;
  level: number;
  members: number;
  winRate: string;
  score: string;
}

export interface FeaturedGuildMatch {
  id: string;
  category: string;
  endsIn: string;
  guild1: { name: string; tag: string; score: number; members: number };
  guild2: { name: string; tag: string; score: number; members: number };
}

export interface HexTerritoryNode {
  nodeKey: string;
  name: string;
  region: string;
  topicTag: string;
  hexQ: number;
  hexR: number;
  ownerGuildName?: string | null;
  conquestPoints: number;
  bannerColor?: string;
}

export interface TerritoryMapResponse {
  season: number;
  nodes: HexTerritoryNode[];
}

const REGION_COLOR_MAP: Record<string, string> = {
  'Frontend Core': '#38BDF8',
  'Systems Frontier': '#F97316',
  'Data Stronghold': '#34D399',
  'AI Citadel': '#C084FC',
  'Cloud & Infra': '#22D3EE',
  'API Ridge': '#FBBF24',
};

function unwrapPayload<T>(response: { data: ApiResponse<T> | T }): T {
  const raw = response.data as ApiResponse<T> | T;
  if (raw && typeof raw === 'object' && 'success' in raw && 'data' in raw) {
    return extractData<T>({ data: raw as ApiResponse<T> });
  }
  return raw as T;
}

function normalizeClanRow(raw: Partial<ClanRow> & { membersCount?: number }, idx: number): ClanRow {
  return {
    id: raw.id,
    rank: Number(raw.rank || idx + 1),
    name: String(raw.name || 'Unnamed Guild'),
    slug: raw.slug,
    tag: String(raw.tag || 'GUILD').toUpperCase(),
    totalXp: Number(raw.totalXp || 0),
    level: Number(raw.level || 1),
    members: Number(raw.members ?? raw.membersCount ?? 0),
    winRate: String(raw.winRate || '0%'),
    score: String(raw.score || `#${idx + 1}`),
  };
}

function normalizeTerritoryNode(raw: Partial<HexTerritoryNode>): HexTerritoryNode {
  const region = String(raw.region || 'Frontier');
  return {
    nodeKey: String(raw.nodeKey || ''),
    name: String(raw.name || 'Unknown Sector'),
    region,
    topicTag: String(raw.topicTag || 'oss'),
    hexQ: Number(raw.hexQ ?? 0),
    hexR: Number(raw.hexR ?? 0),
    ownerGuildName: raw.ownerGuildName ?? null,
    conquestPoints: Number(raw.conquestPoints ?? 0),
    bannerColor: raw.bannerColor ?? (raw.ownerGuildName ? REGION_COLOR_MAP[region] || '#38BDF8' : '#A1A1AA'),
  };
}

export function useGuildLeaderboardQuery(limit = 20) {
  return useQuery({
    queryKey: [...GUILDS_QUERY_KEY, 'leaderboard', limit],
    queryFn: async (): Promise<ClanRow[]> => {
      const response = await apiClient.get<ApiResponse<ClanRow[]> | ClanRow[]>(
        '/guilds/leaderboard',
        { params: { limit } },
      );
      const data = unwrapPayload<ClanRow[]>(response);
      return Array.isArray(data) ? data.map(normalizeClanRow) : [];
    },
    retry: false,
  });
}

export function useFeaturedGuildMatchQuery() {
  return useQuery({
    queryKey: [...GUILDS_QUERY_KEY, 'featured-match'],
    queryFn: async (): Promise<FeaturedGuildMatch | null> => {
      const response = await apiClient.get<ApiResponse<FeaturedGuildMatch | null> | FeaturedGuildMatch | null>(
        '/guilds/matchups/featured',
      );
      const data = unwrapPayload<FeaturedGuildMatch | null>(response);
      return data && data.guild1 && data.guild2 ? data : null;
    },
    retry: false,
  });
}

export function useCreateGuildMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: GuildCreationData) => {
      const normalizedTag = data.tag.trim().toUpperCase();
      const slug =
        data.name
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || normalizedTag.toLowerCase();

      const response = await apiClient.post('/guilds', {
        name: data.name.trim(),
        slug,
        tag: normalizedTag,
        description: data.description.trim(),
        isPrivate: data.joinPolicy !== 'open',
      });
      return unwrapPayload(response);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: GUILDS_QUERY_KEY });
    },
  });
}

export function useTerritoryMapQuery() {
  return useQuery({
    queryKey: [...GUILDS_QUERY_KEY, 'territories', 'map'],
    queryFn: async (): Promise<TerritoryMapResponse> => {
      const response = await apiClient.get<ApiResponse<TerritoryMapResponse> | TerritoryMapResponse>(
        '/guilds/territories/map',
      );
      const raw = unwrapPayload<TerritoryMapResponse>(response);
      return {
        season: Number(raw?.season || 1),
        nodes: Array.isArray(raw?.nodes) ? raw.nodes.map(normalizeTerritoryNode) : [],
      };
    },
    retry: false,
  });
}
