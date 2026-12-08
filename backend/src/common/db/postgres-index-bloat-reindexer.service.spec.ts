import type { ReindexPlan } from '../../types/db';
import { PostgresIndexBloatReindexerService } from './postgres-index-bloat-reindexer.service';

describe('PostgresIndexBloatReindexerService (#7458)', () => {
  let service: PostgresIndexBloatReindexerService;

  beforeEach(() => {
    service = new PostgresIndexBloatReindexerService();
  });

  it('evaluates index bloat eligibility and builds concurrent reindex plans', () => {
    const eligible = service.evaluateIndex('submissions', 'idx_submissions_user', 42.5);
    expect(eligible).toEqual({
      indexName: 'idx_submissions_user',
      tableName: 'submissions',
      bloatPercentage: 42.5,
      isEligibleForReindex: true,
      reindexSql: 'REINDEX INDEX CONCURRENTLY idx_submissions_user;',
    });

    const plan: ReindexPlan = { ...eligible, concurrent: true };
    expect(plan.isEligibleForReindex).toBe(true);

    const healthy = service.evaluateIndex('users', 'idx_users_email', 12.0);
    expect(healthy.isEligibleForReindex).toBe(false);
  });

  it('filters batch reindex plans to indexes meeting the bloat threshold', () => {
    const batch = service.generateBatchPlan([
      { table: 'users', index: 'idx_users_pk', bloat: 10 },
      { table: 'battles', index: 'idx_battles_status', bloat: 35 },
      { table: 'logs', index: 'idx_logs_ts', bloat: 78 },
    ]);

    expect(batch).toHaveLength(2);
    expect(batch.map((item) => item.indexName)).toEqual([
      'idx_battles_status',
      'idx_logs_ts',
    ]);
  });
});
