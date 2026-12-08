'use client';

import { useState } from 'react';
import { Shield, Trophy, Sparkles, Swords, Search, AlertCircle, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { GuildBattleCard } from '@/components/guilds/guild-battle-card';
import { TerritoryMap } from '@/components/guilds/territory-map';
import { GuildCreateModal, GuildCreationData } from '@/components/guilds/guild-create-modal';
import { Input } from '@/components/ui/input';
import { BackToTop } from '@/components/ui/back-to-top';
import {
  useCreateGuildMutation,
  useFeaturedGuildMatchQuery,
  useGuildLeaderboardQuery,
} from '@/hooks/api/use-guilds';

export default function GuildLeaderboardPage() {
  const [search, setSearch] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const {
    data: clans = [],
    isLoading: isLeaderboardLoading,
    isError: isLeaderboardError,
    refetch: refetchLeaderboard,
  } = useGuildLeaderboardQuery();
  const { data: featuredMatch } = useFeaturedGuildMatchQuery();
  const createGuildMutation = useCreateGuildMutation();

  const handleGuildCreated = (data: GuildCreationData) => {
    createGuildMutation.mutate(data, {
      onSuccess: () => {
        toast.success(`Guild [${data.tag.trim().toUpperCase()}] created and ranked!`);
        setSearch('');
        setIsCreateOpen(false);
      },
      onError: () => {
        toast.error('Failed to persist guild creation to backend API.');
      },
    });
  };

  const normalizedQuery = search.trim().toLowerCase();
  const filteredClans = normalizedQuery
    ? clans.filter(
        (c) =>
          c.name.toLowerCase().includes(normalizedQuery) ||
          c.tag.toLowerCase().includes(normalizedQuery),
      )
    : clans;

  return (
    <div data-testid="guilds-leaderboard-page" className="space-y-8 max-w-6xl mx-auto pb-12">
      {/* Header */}
      <div className="p-8 rounded-3xl bg-slate-900/60 border border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-xs font-semibold text-cyan-400 mb-2">
            <Trophy className="w-3.5 h-3.5" />
            <span>Competitive Clans</span>
          </div>
          <h1 className="text-3xl font-black text-white flex items-center gap-3">
            <Shield className="w-8 h-8 text-cyan-400" />
            Developer Guild Leaderboard
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Aggregated clan velocity, weekend tournament matchups, and global prestige rankings.
          </p>
        </div>

        <button
          type="button"
          data-testid="open-create-guild-modal-btn"
          onClick={() => setIsCreateOpen(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black text-xs font-bold transition-all shadow-lg shadow-cyan-500/20 active:scale-95 cursor-pointer shrink-0"
        >
          <Sparkles className="w-4 h-4" />
          <span>+ Create Guild</span>
        </button>
      </div>

      {/* 2D Tactical Territory Conquest Map */}
      <TerritoryMap userGuildTag={clans[0]?.tag} />

      {/* Live Featured GvG Match Card */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
          <Swords className="w-4 h-4 text-rose-500" />
          <span>Featured Live Matchup</span>
        </h3>
        {featuredMatch ? (
          <GuildBattleCard battle={featuredMatch} />
        ) : (
          <div
            data-testid="empty-featured-matchup"
            className="rounded-2xl border border-white/10 bg-slate-950/60 p-6 text-xs text-slate-400"
          >
            At least two active guilds are required to schedule a live GvG tournament matchup.
          </div>
        )}
      </div>

      {/* Clan Leaderboard Table */}
      <div className="p-6 rounded-3xl bg-slate-950/80 border border-white/10 space-y-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            <span>Top Tier Guild Rankings</span>
          </h3>
          <div className="w-full sm:w-64">
            <Input
              data-testid="guilds-search-input"
              placeholder="Search clans by name or tag..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-black/40 border-white/10 text-white text-xs rounded-xl"
            />
          </div>
        </div>

        {isLeaderboardLoading ? (
          <div data-testid="guilds-leaderboard-loading" className="space-y-2 py-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-12 rounded-xl bg-white/[0.04] animate-pulse" />
            ))}
          </div>
        ) : isLeaderboardError ? (
          <div
            data-testid="guilds-leaderboard-error"
            className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 flex items-center justify-between"
          >
            <div className="flex items-center gap-2 text-xs text-rose-200">
              <AlertCircle className="w-4 h-4 text-rose-400" />
              <span>Unable to fetch guild leaderboard from backend API.</span>
            </div>
            <button
              type="button"
              onClick={() => void refetchLeaderboard()}
              className="px-3 py-1.5 rounded-lg bg-rose-500/20 text-xs font-semibold text-rose-100 flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-300">
              <thead className="border-b border-white/10 text-xs uppercase font-semibold text-slate-400">
                <tr>
                  <th className="py-3 px-3">Rank</th>
                  <th className="py-3 px-3">Clan</th>
                  <th className="py-3 px-3">Level</th>
                  <th className="py-3 px-3">Total XP</th>
                  <th className="py-3 px-3">Members</th>
                  <th className="py-3 px-3 text-right">Win Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-medium">
                {filteredClans.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 px-4 text-center">
                      <div className="flex flex-col items-center gap-2 text-slate-400">
                        <Search className="w-6 h-6 text-slate-500" />
                        <p className="text-sm font-medium text-white">
                          {normalizedQuery
                            ? `No guilds found matching "${search.trim()}"`
                            : 'No registered guilds ranked yet'}
                        </p>
                        {normalizedQuery && (
                          <button
                            type="button"
                            onClick={() => setSearch('')}
                            className="mt-1 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-cyan-400 font-semibold transition-colors cursor-pointer"
                          >
                            Clear search
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredClans.map((clan) => (
                    <tr
                      key={clan.id || clan.tag}
                      data-testid={`guild-row-${clan.tag}`}
                      className="hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="py-3.5 px-3">
                        <span className="font-mono font-bold text-white">#{clan.rank}</span>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-2.5">
                          <span className="px-2 py-0.5 rounded text-[10px] font-black bg-white/10 text-cyan-400 border border-white/10">
                            {clan.tag}
                          </span>
                          <span className="font-bold text-white">{clan.name}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <span className="px-2 py-0.5 rounded-full text-xs bg-purple-500/10 text-purple-400 border border-purple-500/20 font-bold">
                          Lvl {clan.level}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 font-mono font-bold text-cyan-300">
                        {clan.totalXp.toLocaleString()} XP
                      </td>
                      <td className="py-3.5 px-3 text-slate-400">{clan.members} / 25</td>
                      <td className="py-3.5 px-3 text-right font-bold text-emerald-400">
                        {clan.winRate}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Floating Back to Top Button */}
      <BackToTop className="bottom-20 md:bottom-6" />

      {/* Guild Creation Wizard Modal */}
      <GuildCreateModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onGuildCreated={handleGuildCreated}
      />
    </div>
  );
}
