import { QueryProjectionOptimizerService } from './query-projection-optimizer.service';

describe('QueryProjectionOptimizerService (#7457)', () => {
  const service = new QueryProjectionOptimizerService();

  it('rewrites SELECT * queries with explicit requested projection fields', () => {
    const result = service.optimizeQuery(
      'SELECT   *   FROM submissions WHERE user_id = 1;',
      ['id', 'status'],
    );
    expect(result.optimizedSql).toBe(
      'SELECT "id", "status" FROM submissions WHERE user_id = 1;',
    );
    expect(result.strippedColumns).toHaveLength(4);
    expect(result.estimatedPayloadSavingsPercent).toBe(80);
  });

  it('defaults to lightweight projection when requestedFields is omitted', () => {
    const result = service.optimizeQuery('select * from battles');
    expect(result.optimizedSql).toBe(
      'SELECT "id", "created_at", "updated_at", "status" FROM battles',
    );
    expect(result.strippedColumns).toEqual([
      'raw_trace',
      'ast_tree',
      'telemetry_blob',
      'submission_code',
    ]);
  });

  it('leaves explicit SELECT projection queries unchanged', () => {
    const query = 'SELECT id, title FROM challenges WHERE id = 10;';
    const result = service.optimizeQuery(query, ['id', 'title']);
    expect(result.optimizedSql).toBe(query);
    expect(result.strippedColumns).toEqual([]);
    expect(result.estimatedPayloadSavingsPercent).toBe(0);
  });
});
