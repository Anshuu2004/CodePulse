import { IntentDecomposerService } from './intent-decomposer.service';
import { VectorSearchService } from './vector-search.service';

describe('Search IntentDecomposer & VectorSearch Strict Types', () => {
  it('scores developer candidates cleanly from typed Prisma query results', async () => {
    const prismaMock = {
      user: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'dev-1',
            username: 'rust_dev',
            name: 'Ada Systems',
            bio: 'Distributed Rust developer',
            avatar: null,
            location: 'Berlin, DE',
            languages: [{ name: 'Rust' }],
            battleRating: { elo: 1950 },
            rating: { level: 12, rank: 4 },
            _count: {
              battlesAsChallenger: 15,
              battlesAsOpponent: 10,
              wonBattles: 20,
            },
          },
        ]),
      },
      repository: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    } as never;

    const vectorService = new VectorSearchService(prismaMock);
    const redisMock = { get: jest.fn().mockResolvedValue(null), set: jest.fn() } as never;
    const service = new IntentDecomposerService(prismaMock, redisMock, vectorService);

    const response = await service.smartSearch(
      'Rust developers in Berlin with 1500 elo',
    );

    expect(response.total).toBeGreaterThanOrEqual(1);
    expect(response.results[0].title).toBe('Ada Systems');
    expect(response.results[0].elo).toBe(1950);

    const vecHits = await vectorService.searchSemantic('Rust', 5);
    expect(vecHits).toHaveLength(1);
    expect(vecHits[0].username).toBe('rust_dev');
  });
});
