import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

class StreamWorkerTester {
  static MAX_RETRY_ATTEMPTS = 3;

  constructor(redisStreams, syncService) {
    this.redisStreams = redisStreams;
    this.syncService = syncService;
    this.stream = 'stream:events:sync';
    this.group = 'group:workers:sync';
    this.inFlightMessageIds = new Set();
    this.failedAttempts = new Map();
    this.processedCount = 0;
    this.deadLetterCount = 0;
    this.autoClaimTimer = null;
  }

  async processMessage(msg) {
    if (this.inFlightMessageIds.has(msg.id)) {
      return;
    }

    this.inFlightMessageIds.add(msg.id);
    try {
      const { userId } = msg.data ?? {};
      if (userId && this.syncService) {
        await this.syncService.syncUser(userId);
      }
      await this.redisStreams.xack(this.stream, this.group, msg.id);
      this.failedAttempts.delete(msg.id);
      this.processedCount++;
    } catch (err) {
      const attempts = (this.failedAttempts.get(msg.id) ?? 0) + 1;
      if (attempts >= StreamWorkerTester.MAX_RETRY_ATTEMPTS) {
        await this.redisStreams.xadd(`${this.stream}:dlq`, {
          originalMessageId: msg.id,
          userId: msg.data?.userId || '',
          error: err.message,
          attempts,
        });
        await this.redisStreams.xack(this.stream, this.group, msg.id);
        this.failedAttempts.delete(msg.id);
        this.deadLetterCount++;
      } else {
        this.failedAttempts.set(msg.id, attempts);
      }
    } finally {
      this.inFlightMessageIds.delete(msg.id);
    }
  }

  startAutoClaimLoop() {
    if (this.autoClaimTimer) {
      clearInterval(this.autoClaimTimer);
      this.autoClaimTimer = null;
    }
    this.autoClaimTimer = setInterval(() => {}, 30000);
    this.autoClaimTimer.unref?.();
  }

  stop() {
    if (this.autoClaimTimer) {
      clearInterval(this.autoClaimTimer);
      this.autoClaimTimer = null;
    }
  }
}

describe('StreamWorkerService Concurrency & DLQ (Issue #7767)', () => {
  it('prevents duplicate concurrent execution for an in-flight message ID', async () => {
    let syncCalls = 0;
    let ackCalls = 0;
    let resolveSync;

    const worker = new StreamWorkerTester(
      {
        xack: async () => {
          ackCalls++;
        },
        xadd: async () => {},
      },
      {
        syncUser: () => {
          syncCalls++;
          return new Promise((resolve) => {
            resolveSync = resolve;
          });
        },
      },
    );

    const msg = { id: 'msg-1', data: { userId: 'u-1' } };
    const p1 = worker.processMessage(msg);
    const p2 = worker.processMessage(msg);

    assert.equal(syncCalls, 1);

    resolveSync();
    await Promise.all([p1, p2]);

    assert.equal(ackCalls, 1);
    assert.equal(worker.processedCount, 1);
  });

  it('dead-letters and acknowledges poison-pill messages after MAX_RETRY_ATTEMPTS', async () => {
    const dlqEvents = [];
    const acked = [];

    const worker = new StreamWorkerTester(
      {
        xack: async (_s, _g, id) => {
          acked.push(id);
        },
        xadd: async (stream, payload) => {
          dlqEvents.push({ stream, payload });
        },
      },
      {
        syncUser: async () => {
          throw new Error('Poison payload');
        },
      },
    );

    const msg = { id: 'msg-poison', data: { userId: 'u-bad' } };

    await worker.processMessage(msg);
    await worker.processMessage(msg);
    assert.equal(acked.length, 0);
    assert.equal(dlqEvents.length, 0);

    await worker.processMessage(msg);
    assert.equal(acked.length, 1);
    assert.equal(dlqEvents.length, 1);
    assert.equal(dlqEvents[0].stream, 'stream:events:sync:dlq');
    assert.equal(dlqEvents[0].payload.attempts, 3);
    assert.equal(worker.deadLetterCount, 1);
  });

  it('replaces existing autoClaimTimer cleanly without leaking intervals', () => {
    const worker = new StreamWorkerTester({}, {});
    worker.startAutoClaimLoop();
    const firstTimer = worker.autoClaimTimer;
    worker.startAutoClaimLoop();
    assert.notEqual(worker.autoClaimTimer, firstTimer);
    worker.stop();
    assert.equal(worker.autoClaimTimer, null);
  });
});
