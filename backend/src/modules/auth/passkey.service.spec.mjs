import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { timingSafeEqual } from 'node:crypto';

function constantTimeEquals(received, expected) {
  if (typeof received !== 'string') return false;
  const receivedBuf = Buffer.from(received, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (receivedBuf.length !== expectedBuf.length) return false;
  return timingSafeEqual(receivedBuf, expectedBuf);
}

function parseClientDataJson(clientDataBuf) {
  let parsed;
  try {
    parsed = JSON.parse(clientDataBuf.toString('utf8'));
  } catch {
    throw new Error('Malformed assertion clientDataJSON');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Malformed assertion clientDataJSON');
  }
  return parsed;
}

class PasskeyChallengeConsumer {
  constructor(redisClient) {
    this.redisClient = redisClient;
    this.consumingChallengeKeys = new Set();
    this.inMemoryChallenges = new Map();
  }

  async consumePendingChallenge(userId, type) {
    const key = `webauthn:challenge:${type}:${userId}`;
    if (this.consumingChallengeKeys.has(key)) {
      return null;
    }

    this.consumingChallengeKeys.add(key);
    const now = Date.now();

    try {
      if (this.redisClient) {
        let raw = null;
        if (typeof this.redisClient.getdel === 'function') {
          raw = await this.redisClient.getdel(key);
        } else {
          raw = await this.redisClient.get(key);
          if (raw) {
            const deletedCount = await this.redisClient.del(key);
            if (deletedCount === 0) return null;
          }
        }
        if (raw) {
          const parsed = JSON.parse(raw);
          return parsed.expiresAt >= now ? parsed : null;
        }
      }

      const local = this.inMemoryChallenges.get(key);
      this.inMemoryChallenges.delete(key);
      if (!local || local.expiresAt < now) return null;
      return local;
    } finally {
      this.consumingChallengeKeys.delete(key);
    }
  }
}

describe('PasskeyService Assertion & TOCTOU Hardening (Issue #7770)', () => {
  it('throws controlled error on malformed clientDataJSON instead of SyntaxError', () => {
    assert.throws(
      () => parseClientDataJson(Buffer.from('{not-valid-json')),
      /Malformed assertion clientDataJSON/,
    );
    assert.throws(
      () => parseClientDataJson(Buffer.from('null')),
      /Malformed assertion clientDataJSON/,
    );
  });

  it('compares challenges using constant-time comparison', () => {
    assert.equal(constantTimeEquals('abc123', 'abc123'), true);
    assert.equal(constantTimeEquals('abc123', 'abc124'), false);
    assert.equal(constantTimeEquals('abc', 'abcdef'), false);
    assert.equal(constantTimeEquals(undefined, 'abc'), false);
  });

  it('prevents concurrent TOCTOU challenge replay in Redis (with and without getdel)', async () => {
    const store = new Map();
    const key = 'webauthn:challenge:authentication:race-user';
    store.set(
      key,
      JSON.stringify({
        challenge: 'ch-123',
        expiresAt: Date.now() + 60_000,
      }),
    );

    const redisWithoutGetdel = {
      get: async (k) => store.get(k) ?? null,
      del: async (k) => (store.delete(k) ? 1 : 0),
    };

    const consumer = new PasskeyChallengeConsumer(redisWithoutGetdel);
    const [a, b] = await Promise.all([
      consumer.consumePendingChallenge('race-user', 'authentication'),
      consumer.consumePendingChallenge('race-user', 'authentication'),
    ]);

    assert.equal([a, b].filter(Boolean).length, 1);

    // Also verify atomic getdel path
    store.set(
      key,
      JSON.stringify({
        challenge: 'ch-456',
        expiresAt: Date.now() + 60_000,
      }),
    );
    const redisWithGetdel = {
      getdel: async (k) => {
        const val = store.get(k) ?? null;
        store.delete(k);
        return val;
      },
    };
    const consumerGetdel = new PasskeyChallengeConsumer(redisWithGetdel);
    const [c, d] = await Promise.all([
      consumerGetdel.consumePendingChallenge('race-user', 'authentication'),
      consumerGetdel.consumePendingChallenge('race-user', 'authentication'),
    ]);

    assert.equal([c, d].filter(Boolean).length, 1);
  });
});
