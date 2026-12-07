import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  DuckDbWasmService,
  type RepositoryCommitRecord,
} from '../components/analytics/duckdb-wasm.service';

const SYNCED_COMMITS: RepositoryCommitRecord[] = [
  {
    commit_hash: 'a1b2c3d',
    author: 'ada',
    folder: 'src/components',
    file_extension: '.tsx',
    lines_added: 48,
    lines_deleted: 12,
    timestamp: '2026-12-01T10:15:00.000Z',
    hour_of_day: 10,
    day_of_week: 'Tue',
    is_merge: false,
  },
  {
    commit_hash: 'e4f5g6h',
    author: 'ada',
    folder: 'backend/src',
    file_extension: '.ts',
    lines_added: 92,
    lines_deleted: 8,
    timestamp: '2026-12-01T14:30:00.000Z',
    hour_of_day: 14,
    day_of_week: 'Tue',
    is_merge: false,
  },
  {
    commit_hash: 'i7j8k9l',
    author: 'grace',
    folder: 'src/lib',
    file_extension: '.ts',
    lines_added: 30,
    lines_deleted: 4,
    timestamp: '2026-12-02T14:45:00.000Z',
    hour_of_day: 14,
    day_of_week: 'Wed',
    is_merge: true,
  },
];

describe('DuckDbWasmService In-Browser Analytics Engine', () => {
  let duckDb: DuckDbWasmService;
  const originalFetch = globalThis.fetch;

  beforeEach(async () => {
    duckDb = DuckDbWasmService.getInstance();
    duckDb.reset();
    await duckDb.init({ commits: SYNCED_COMMITS, batchSize: 2 });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('initializes in-memory tables and does not fabricate mock commits when empty', async () => {
    duckDb.reset();
    await duckDb.init();
    const tables = duckDb.getTableNames();
    expect(tables).toContain('commits');
    expect(tables).toContain('battles');

    const res = await duckDb.executeQuery('SELECT * FROM commits;');
    expect(res.totalRows).toBe(0);
  });

  it('executes analytical query (commits by hour) on hydrated commits in under 20ms', async () => {
    const sql = 'SELECT hour_of_day, COUNT(*) AS commit_count FROM commits GROUP BY hour_of_day;';
    const result = await duckDb.executeQuery(sql);

    expect(result.executionTimeMs).toBeLessThan(20);
    expect(result.rows.length).toBe(24);
    expect(result.rows[14].commit_count).toBe(2);
    expect(result.columns.map((c) => c.name)).toContain('hour_of_day');
    expect(result.columns.map((c) => c.name)).toContain('commit_count');
  });

  it('executes analytical aggregation on file extensions', async () => {
    const sql = 'SELECT file_extension, SUM(lines_added) FROM commits GROUP BY file_extension;';
    const result = await duckDb.executeQuery(sql);

    expect(result.rows.length).toBe(2);
    expect(result.columns.find((c) => c.name === 'file_extension')).toBeDefined();
    expect(result.columns.find((c) => c.name === 'total_additions')?.type).toBe('NUMBER');
    const tsRow = result.rows.find((r) => r.file_extension === '.ts');
    expect(tsRow?.total_additions).toBe(122);
  });

  it('fetches and incrementally batches live backend commits without duplicates', async () => {
    duckDb.reset();
    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        commits: [
          { sha: 'hash_1', author: 'linus', filePath: 'src/core/engine.ts', additions: 40, deletions: 5 },
          { sha: 'hash_2', author: 'linus', filePath: 'src/core/parser.ts', additions: 60, deletions: 10 },
          { sha: 'hash_1', author: 'linus', filePath: 'src/core/engine.ts', additions: 40, deletions: 5 },
        ],
      }),
    }) as unknown as typeof fetch;

    await duckDb.init({ username: 'linus', batchSize: 1 });
    const res = await duckDb.executeQuery('SELECT * FROM commits;');
    expect(res.totalRows).toBe(2);
  });

  it('supports client-side CSV export of query results', async () => {
    const sql = 'SELECT hour_of_day, commit_count FROM commits GROUP BY hour_of_day;';
    const result = await duckDb.executeQuery(sql);
    const csv = duckDb.exportToCsv(result);

    expect(csv).toContain('hour_of_day,commit_count');
    expect(csv.split('\n').length).toBe(25);
  });

  it('allows importing custom datasets into client-side tables', () => {
    const customData = [
      { repo: 'repo-a', stars: 120, language: 'TypeScript' },
      { repo: 'repo-b', stars: 85, language: 'Rust' },
    ];
    duckDb.importTable('custom_repos', customData);
    expect(duckDb.getTableNames()).toContain('custom_repos');
  });
});
