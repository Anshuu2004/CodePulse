import { randomUUID } from 'node:crypto';
import { PrismaClient, Difficulty } from '@prisma/client';
import { ProblemAuthoringService } from './problem-authoring.service';
import { XpService } from '../xp/xp.service';
import { PrismaService } from '../../prisma/prisma.service';
import { LevelsService } from '../levels/levels.service';

// Opt in only against a disposable local database with the additive migration applied.
const url = process.env.AUTHORING_TEST_DATABASE_URL;
if (
  url &&
  !['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname)
) {
  throw new Error(
    'Authoring persistence tests require a disposable localhost database',
  );
}
const localDescribe = url ? describe : describe.skip;
localDescribe('durable authoring and royalty transactions (PostgreSQL)', () => {
  let db: PrismaClient;
  let author: string, player: string, stranger: string;
  let xp: XpService;
  let service: ProblemAuthoringService;
  const makeService = (awards = xp) =>
    new ProblemAuthoringService(db as PrismaService, awards);
  beforeAll(async () => {
    db = new PrismaClient({ datasources: { db: { url: url! } } });
    [author, player, stranger] = await Promise.all(
      ['author', 'player', 'stranger'].map(async (role) => {
        const user = await db.user.create({
          data: { username: `royalty-${role}-${randomUUID()}` },
        });
        await db.developerRating.create({ data: { userId: user.id } });
        return user.id;
      }),
    );
    // Actual XP ledger implementation; level side effects are independently tested.
    xp = new XpService(
      db as PrismaService,
      {
        checkAndLevelUp: async (userId: string, tx: PrismaClient) =>
          tx.developerRating.findUniqueOrThrow({ where: { userId } }),
      } as unknown as LevelsService,
    );
    service = makeService();
  });
  afterAll(async () => {
    await db?.$disconnect();
  });
  async function publish() {
    const instance = makeService();
    jest.spyOn(instance, 'executePropertyFuzzing').mockResolvedValue({
      totalCasesExecuted: 1000,
      passedCases: 1000,
      failedCases: 0,
      timedOutCases: 0,
      memoryExceededCases: 0,
      executionTimeMs: 1,
      edgeCaseCoverage: {
        emptyStringsTested: true,
        negativeNumbersTested: true,
        extremeArraysTested: true,
        boundaryNumbersTested: true,
        unicodeTested: true,
      },
    });
    jest
      .spyOn(instance, 'scoreProblemQuality')
      .mockReturnValue({
        overallScore: 100,
        testCoveragePercentage: 100,
        descriptionClarityScore: 100,
        problemNoveltyIndex: 100,
        isApproved: true,
        rejectionReasons: [],
      });
    return instance.submitProblem({
      title: 'Durable transaction fixture',
      description:
        'A local fixture with enough description to validate durable challenge publication.',
      referenceSolution: 'export function solve(x: number) { return x; }',
      authorId: author,
      difficulty: Difficulty.EASY,
    });
  }
  async function battle(challengeId: string, completed = true) {
    return db.battle.create({
      data: {
        challengerId: player,
        opponentId: stranger,
        challengeId,
        category: 'ALGORITHMS',
        status: completed ? 'COMPLETED' : 'PENDING',
        endsAt: new Date(),
      },
    });
  }
  it('survives service re-instantiation and scopes author reads', async () => {
    const problem = await publish();
    expect(
      (await makeService().getAuthoredProblem(problem.id, author))
        ?.publishedChallengeId,
    ).toBe(problem.publishedChallengeId);
    expect(
      await makeService().getAuthoredProblem(problem.id, stranger),
    ).toBeUndefined();
    expect(
      (await makeService().listAuthoredProblems(author)).some(
        (p) => p.id === problem.id,
      ),
    ).toBe(true);
  });
  it('concurrent retries produce one receipt, XP event and counter increment', async () => {
    const problem = await publish(),
      use = await battle(problem.publishedChallengeId!);
    const before = await db.developerRating.findUniqueOrThrow({
      where: { userId: author },
    });
    await Promise.all(
      Array.from({ length: 5 }, () =>
        makeService().awardAuthorRoyalty(
          problem.publishedChallengeId!,
          use.id,
          50,
          player,
        ),
      ),
    );
    const updated = await db.authoredProblem.findUniqueOrThrow({
      where: { id: problem.id },
    });
    expect([updated.usageCount, updated.royaltiesAwarded]).toEqual([1, 50]);
    const receipts = await db.authorRoyaltyReceipt.findMany({
      where: { problemId: problem.id },
    });
    expect(receipts).toHaveLength(1);
    const ledger = await db.xpTransaction.findUniqueOrThrow({
      where: { eventKey: receipts[0].xpEventKey },
    });
    expect([ledger.userId, ledger.amount, ledger.source]).toEqual([
      author,
      50,
      'CHALLENGE_ROYALTY',
    ]);
    expect(
      (
        await db.developerRating.findUniqueOrThrow({
          where: { userId: author },
        })
      ).xp,
    ).toBe(before.xp + 50);
    await expect(
      service.awardAuthorRoyalty(problem.id, use.id, 51, player),
    ).rejects.toThrow('different amount');
  });
  it('rolls back an XP write when downstream work fails, then permits a safe retry', async () => {
    const problem = await publish(),
      use = await battle(problem.publishedChallengeId!);
    const before = await db.developerRating.findUniqueOrThrow({
      where: { userId: author },
    });
    const failingXp = {
      addXp: async (...args: Parameters<XpService['addXp']>) => {
        await xp.addXp(...args);
        throw new Error('injected failure after XP');
      },
    } as unknown as XpService;
    await expect(
      makeService(failingXp).awardAuthorRoyalty(problem.id, use.id),
    ).rejects.toThrow('injected failure');
    expect(
      await db.authorRoyaltyReceipt.count({ where: { problemId: problem.id } }),
    ).toBe(0);
    expect(
      await db.xpTransaction.count({
        where: { description: { contains: problem.id } },
      }),
    ).toBe(0);
    expect(
      (
        await db.developerRating.findUniqueOrThrow({
          where: { userId: author },
        })
      ).xp,
    ).toBe(before.xp);
    expect(
      (
        await db.authoredProblem.findUniqueOrThrow({
          where: { id: problem.id },
        })
      ).usageCount,
    ).toBe(0);
    await service.awardAuthorRoyalty(problem.id, use.id);
    expect(
      (
        await db.authoredProblem.findUniqueOrThrow({
          where: { id: problem.id },
        })
      ).usageCount,
    ).toBe(1);
  });
  it('rejects invalid awards, foreign actors and uncompleted or mismatched battles', async () => {
    const problem = await publish(),
      other = await publish(),
      use = await battle(problem.publishedChallengeId!);
    for (const amount of [0, -1, 1.5, NaN])
      await expect(
        service.awardAuthorRoyalty(problem.id, use.id, amount),
      ).rejects.toThrow('Invalid royalty');
    await expect(
      service.awardAuthorRoyalty(problem.id, use.id, 50, 'foreign'),
    ).rejects.toThrow('Only the author');
    await expect(service.awardAuthorRoyalty(other.id, use.id)).rejects.toThrow(
      'completed battle',
    );
    const pending = await battle(problem.publishedChallengeId!, false);
    await expect(
      service.awardAuthorRoyalty(problem.id, pending.id),
    ).rejects.toThrow('completed battle');
    await expect(
      service.awardAuthorRoyalty('legacy-without-author', use.id),
    ).rejects.toThrow('legacy challenges');
    expect(
      await db.authorRoyaltyReceipt.count({ where: { problemId: problem.id } }),
    ).toBe(0);
  });
  it('does not leave a published challenge when authored-record persistence fails', async () => {
    const instance = makeService();
    jest
      .spyOn(instance, 'executePropertyFuzzing')
      .mockResolvedValue({
        totalCasesExecuted: 1000,
        passedCases: 1000,
        failedCases: 0,
        timedOutCases: 0,
        memoryExceededCases: 0,
        executionTimeMs: 1,
        edgeCaseCoverage: {
          emptyStringsTested: true,
          negativeNumbersTested: true,
          extremeArraysTested: true,
          boundaryNumbersTested: true,
          unicodeTested: true,
        },
      });
    jest
      .spyOn(instance, 'scoreProblemQuality')
      .mockReturnValue({
        overallScore: 100,
        testCoveragePercentage: 100,
        descriptionClarityScore: 100,
        problemNoveltyIndex: 100,
        isApproved: true,
        rejectionReasons: [],
      });
    const title = `rollback-${randomUUID()}`;
    // Invalid author FK fails after challenge creation inside the same transaction.
    await expect(
      instance.submitProblem({
        title,
        description:
          'A local transaction fixture deliberately fails its author foreign key constraint.',
        referenceSolution: 'export function solve() { return 1; }',
        authorId: randomUUID(),
      }),
    ).rejects.toThrow();
    expect(await db.challenge.count({ where: { title } })).toBe(0);
    expect(await db.authoredProblem.count({ where: { title } })).toBe(0);
  });
});
