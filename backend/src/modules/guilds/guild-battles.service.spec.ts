import { GuildBattlesService } from './guild-battles.service';

describe('GuildBattlesService', () => {
  const mockFindMany = jest.fn();
  const prismaMock = {
    guild: {
      findMany: mockFindMany,
    },
  } as never;

  let service: GuildBattlesService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new GuildBattlesService(prismaMock);
  });

  it('queries persisted guilds sorted by totalXp and builds ranked leaderboard entries', async () => {
    mockFindMany.mockResolvedValueOnce([
      {
        id: 'g_1',
        name: 'ZeroCopy Guild',
        slug: 'zerocopy-guild',
        tag: 'ZERO',
        totalXp: 19400,
        level: 8,
        _count: { members: 17 },
      },
      {
        id: 'g_2',
        name: 'WCE Compilers',
        slug: 'wce-compilers',
        tag: 'WCE',
        totalXp: 15200,
        level: 6,
        _count: { members: 14 },
      },
    ]);

    const leaderboard = await service.getGuildLeaderboard(10);

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 10,
        orderBy: { totalXp: 'desc' },
      }),
    );
    expect(leaderboard).toHaveLength(2);
    expect(leaderboard[0]).toMatchObject({
      rank: 1,
      name: 'ZeroCopy Guild',
      tag: 'ZERO',
      totalXp: 19400,
      members: 17,
    });
  });

  it('builds live featured GvG matchup and returns null when fewer than 2 guilds exist', async () => {
    mockFindMany.mockResolvedValueOnce([
      { id: 'g_1', name: 'Only Guild', slug: 'only', tag: 'ONLY', totalXp: 500, level: 1, _count: { members: 3 } },
    ]);
    expect(await service.getFeaturedMatchup()).toBeNull();

    mockFindMany.mockResolvedValueOnce([
      { id: 'g_1', name: 'Alpha Clan', slug: 'alpha', tag: 'ALPHA', totalXp: 9000, level: 5, _count: { members: 12 } },
      { id: 'g_2', name: 'Beta Clan', slug: 'beta', tag: 'BETA', totalXp: 7800, level: 4, _count: { members: 10 } },
    ]);

    const matchup = await service.getFeaturedMatchup();
    expect(matchup).toMatchObject({
      guild1: { name: 'Alpha Clan', tag: 'ALPHA', score: 9000, members: 12 },
      guild2: { name: 'Beta Clan', tag: 'BETA', score: 7800, members: 10 },
    });
  });

  it('calculates live GvG battle scores from top persisted guilds', async () => {
    mockFindMany.mockResolvedValueOnce([
      { id: 'g_1', name: 'Alpha Clan', slug: 'alpha', tag: 'ALPHA', totalXp: 9500, level: 5 },
      { id: 'g_2', name: 'Beta Clan', slug: 'beta', tag: 'BETA', totalXp: 8200, level: 4 },
    ]);

    const result = await service.calculateLiveGvGScores('battle-weekly');
    expect(result).toEqual({
      id: 'battle-weekly',
      guild1Id: 'g_1',
      guild2Id: 'g_2',
      guild1Score: 9500,
      guild2Score: 8200,
      winnerGuildId: 'g_1',
      status: 'ACTIVE',
    });
  });
});
