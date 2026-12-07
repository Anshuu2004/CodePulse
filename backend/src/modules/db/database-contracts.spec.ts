import { CdcStreamerService } from './cdc-streamer.service';
import { MigrationValidatorService } from './migration-validator.service';
import { MvccCoordinatorService } from './mvcc-coordinator.service';
import { PoolWatchdogService } from './pool-watchdog.service';
import { ReadWriteRouterService } from './read-write-router.service';
import { XFetchCacheService } from './x-fetch-cache.service';

describe('Database Contracts & Services (#7459)', () => {
  it('captures and batches CDC events cleanly', () => {
    const cdc = new CdcStreamerService();
    const ev1 = cdc.captureWrite('users', 'INSERT', null, { id: 'u1' });
    const ev2 = cdc.captureWrite('users', 'UPDATE', { id: 'u1' }, { id: 'u1', name: 'A' });
    const batches = cdc.batchEventsForClickhouse([ev1, ev2]);

    expect(ev1.targetTable).toBe('analytics_users');
    expect(ev1.payload).toMatchObject({ op: 'INSERT', after: { id: 'u1' } });
    expect(batches.analytics_users).toHaveLength(2);
  });

  it('validates migrations, MVCC optimistic locking, pool health, read-write routing, and X-Fetch cache', () => {
    const validator = new MigrationValidatorService();
    const safe = validator.validateMigration('CREATE INDEX idx ON users(id);', 'DROP INDEX idx;');
    expect(safe.isRollbackSafe).toBe(true);
    const unsafe = validator.validateMigration('DROP TABLE users;', '');
    expect(unsafe.isRollbackSafe).toBe(false);

    const mvcc = new MvccCoordinatorService();
    expect(mvcc.verifyAndUpdate('doc-1', 1, { x: 1 })).toEqual({ success: true, newVersion: 2 });
    expect(mvcc.verifyAndUpdate('doc-1', 1, { x: 2 })).toEqual({ success: false, newVersion: 2 });

    const watchdog = new PoolWatchdogService();
    watchdog.recordUsage(95, 100);
    expect(watchdog.getPoolHealth().status).toBe('critical');
    expect(watchdog.shouldShed('low', 0.95)).toBe(true);
    expect(watchdog.shouldShed('high', 0.95)).toBe(false);

    const router = new ReadWriteRouterService();
    router.registerReplica('postgres-replica-1', 20);
    expect(router.routeQuery('INSERT INTO t VALUES (1)').target).toBe('primary');
    expect(router.routeQuery('SELECT * FROM t', true).target).toBe('primary');
    expect(router.routeQuery('SELECT * FROM t', false)).toEqual({
      target: 'replica',
      node: 'postgres-replica-1',
    });

    const xfetch = new XFetchCacheService();
    xfetch.set('k1', { ok: true }, 60_000, 10);
    expect(xfetch.get('k1')?.value).toEqual({ ok: true });
    expect(xfetch.get('missing')).toBeNull();
  });
});
