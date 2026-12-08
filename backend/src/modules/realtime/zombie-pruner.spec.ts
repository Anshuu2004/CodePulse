import { ZombiePrunerService } from './zombie-pruner.service';

describe('ZombiePrunerService (#7533)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('tracks active socket heartbeats and prunes orphaned sockets past 45s timeout', () => {
    const pruner = new ZombiePrunerService();

    jest.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
    pruner.registerPing('sock-zombie');

    jest.advanceTimersByTime(50_000);
    pruner.registerPing('sock-healthy');

    expect(pruner.getActiveSessionCount()).toBe(2);

    const pruned = pruner.pruneOrphanedSockets();
    expect(pruned).toEqual(['sock-zombie']);
    expect(pruner.getActiveSessionCount()).toBe(1);
  });
});
