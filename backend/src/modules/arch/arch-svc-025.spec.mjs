import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ArchSvc025Service,
  CircuitBreaker,
  InMemoryMetrics,
  canonicalize,
  digestState,
  findFirstNondeterminism,
} from './arch-svc-025.service.ts';

// ---------------------------------------------------------------- helpers

/** A replica that sums the numeric payloads it is given. */
function sumReplica(id, hooks = {}) {
  let sum = 0;
  return {
    id,
    state: () => sum,
    async apply(command, index) {
      if (hooks.before) await hooks.before(command, index);
      sum += Number(command.payload ?? 0) + (hooks.drift ?? 0);
      return { sum };
    },
    restore: hooks.noRestore
      ? undefined
      : (state) => {
          sum = state.sum;
          hooks.restored?.push(id);
        },
  };
}

function fakeClock(start = 1_000) {
  let t = start;
  return { now: () => t, advance: (ms) => (t += ms) };
}

/** Engine with free backoff, a fixed clock and jitter fixed at the top of the range. */
function makeEngine(config = {}, extra = {}) {
  const clock = fakeClock();
  const sleeps = [];
  const metrics = new InMemoryMetrics();
  const engine = new ArchSvc025Service(config, {
    now: clock.now,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    random: () => 0.999999,
    metrics,
    ...extra,
  });
  return { engine, clock, sleeps, metrics };
}

const cmd = (n, payload = 1) => ({ id: `c${n}`, type: 'add', payload });

// ---------------------------------------------------------------- configuration

describe('ArchSvc025Service configuration (ARCH-CORE-025)', () => {
  it('initializes with default configuration', () => {
    const config = new ArchSvc025Service().getConfig();
    assert.strictEqual(config.enabled, true);
    assert.strictEqual(config.maxRetries, 3);
    assert.strictEqual(config.timeoutMs, 5000);
    assert.strictEqual(config.autoResync, true);
    assert.deepStrictEqual(config.metadata, { subsystem: 'ARCH-CORE-025' });
  });

  it('updates configuration dynamically', () => {
    const service = new ArchSvc025Service();
    service.updateConfig({ maxRetries: 5, enabled: false });
    const config = service.getConfig();
    assert.strictEqual(config.maxRetries, 5);
    assert.strictEqual(config.enabled, false);
  });

  it('ignores undefined values instead of overwriting a setting with them', () => {
    const service = new ArchSvc025Service({ maxRetries: 7 });
    service.updateConfig({ maxRetries: undefined, timeoutMs: 10 });
    assert.strictEqual(service.getConfig().maxRetries, 7);
    assert.strictEqual(service.getConfig().timeoutMs, 10);
  });

  it('returns a copy, so changing it does not change the engine', () => {
    const service = new ArchSvc025Service();
    const config = service.getConfig();
    config.maxRetries = 99;
    config.metadata.subsystem = 'x';
    assert.strictEqual(service.getConfig().maxRetries, 3);
    assert.strictEqual(service.getConfig().metadata.subsystem, 'ARCH-CORE-025');
  });

  it('rejects values that cannot work, and keeps the old settings when an update is rejected', () => {
    assert.throws(() => new ArchSvc025Service({ timeoutMs: 0 }), RangeError);
    assert.throws(() => new ArchSvc025Service({ maxRetries: -1 }), RangeError);
    assert.throws(() => new ArchSvc025Service({ retention: 0 }), RangeError);
    assert.throws(() => new ArchSvc025Service({ breakerFailureThreshold: Number.NaN }), RangeError);
    const service = new ArchSvc025Service();
    assert.throws(() => service.updateConfig({ timeoutMs: -5 }), RangeError);
    assert.strictEqual(service.getConfig().timeoutMs, 5000);
  });
});

// ---------------------------------------------------------------- hashing

describe('canonical state hashing', () => {
  it('does not depend on key order', () => {
    assert.strictEqual(canonicalize({ a: 1, b: { y: 2, x: 3 } }), canonicalize({ b: { x: 3, y: 2 }, a: 1 }));
    assert.strictEqual(digestState({ a: 1, b: 2 }), digestState({ b: 2, a: 1 }));
  });

  it('tells different states apart, including the array order and the type of a value', () => {
    assert.notStrictEqual(digestState({ a: 1 }), digestState({ a: 2 }));
    assert.notStrictEqual(digestState([1, 2]), digestState([2, 1]));
    assert.notStrictEqual(digestState({ a: 1 }), digestState({ a: '1' }));
    assert.notStrictEqual(digestState(null), digestState('null'));
    assert.match(digestState({}), /^[0-9a-f]{64}$/);
  });

  it('treats undefined fields as absent, and -0 as 0', () => {
    assert.strictEqual(digestState({ a: 1, b: undefined }), digestState({ a: 1 }));
    assert.strictEqual(digestState(-0), digestState(0));
  });

  it('does not mix up NaN, the infinities and null', () => {
    const digests = new Set([Number.NaN, Infinity, -Infinity, null].map(digestState));
    assert.strictEqual(digests.size, 4);
  });

  it('handles Map, Set, Date and bigint independent of insertion order', () => {
    assert.strictEqual(digestState(new Map([['a', 1], ['b', 2]])), digestState(new Map([['b', 2], ['a', 1]])));
    assert.strictEqual(digestState(new Set([1, 2, 3])), digestState(new Set([3, 2, 1])));
    assert.strictEqual(digestState(new Date('2026-01-01T00:00:00Z')), digestState(new Date('2026-01-01T00:00:00Z')));
    assert.notStrictEqual(digestState(10n), digestState('10'));
  });

  it('rejects circular state and values that cannot be compared', () => {
    const loop = {};
    loop.self = loop;
    assert.throws(() => canonicalize(loop), /circular/);
    assert.throws(() => canonicalize(() => 1), /cannot be compared/);
    assert.throws(() => canonicalize(Symbol('s')), /cannot be compared/);
  });

  it('allows the same object to appear twice when it is not a cycle', () => {
    const shared = { n: 1 };
    assert.strictEqual(canonicalize({ a: shared, b: shared }), '{"a":{"n":1},"b":{"n":1}}');
  });
});

// ---------------------------------------------------------------- circuit breaker

describe('CircuitBreaker', () => {
  it('opens after the threshold of consecutive failures and refuses calls', () => {
    const clock = fakeClock();
    const b = new CircuitBreaker(2, 100, clock.now);
    assert.strictEqual(b.getState(), 'closed');
    b.recordFailure();
    assert.strictEqual(b.getState(), 'closed');
    b.recordFailure();
    assert.strictEqual(b.getState(), 'open');
    assert.strictEqual(b.tryAcquire(), false);
  });

  it('a success resets the count of consecutive failures', () => {
    const b = new CircuitBreaker(2, 100, fakeClock().now);
    b.recordFailure();
    b.recordSuccess();
    b.recordFailure();
    assert.strictEqual(b.getState(), 'closed');
  });

  it('lets exactly one trial call through after the cooldown', () => {
    const clock = fakeClock();
    const b = new CircuitBreaker(1, 100, clock.now);
    b.recordFailure();
    clock.advance(99);
    assert.strictEqual(b.tryAcquire(), false);
    clock.advance(1);
    assert.strictEqual(b.getState(), 'half_open');
    assert.strictEqual(b.tryAcquire(), true);
    assert.strictEqual(b.tryAcquire(), false);
  });

  it('closes again when the trial succeeds and reopens when it fails', () => {
    const clock = fakeClock();
    const ok = new CircuitBreaker(1, 100, clock.now);
    ok.recordFailure();
    clock.advance(100);
    ok.tryAcquire();
    ok.recordSuccess();
    assert.strictEqual(ok.getState(), 'closed');

    const bad = new CircuitBreaker(1, 100, clock.now);
    bad.recordFailure();
    clock.advance(100);
    bad.tryAcquire();
    bad.recordFailure();
    assert.strictEqual(bad.getState(), 'open');
    assert.strictEqual(bad.tryAcquire(), false);
    clock.advance(100);
    assert.strictEqual(bad.getState(), 'half_open');
  });

  it('release gives back an unused trial slot', () => {
    const clock = fakeClock();
    const b = new CircuitBreaker(1, 10, clock.now);
    b.recordFailure();
    clock.advance(10);
    assert.strictEqual(b.tryAcquire(), true);
    b.release();
    assert.strictEqual(b.tryAcquire(), true);
  });
});

// ---------------------------------------------------------------- replication

describe('ArchSvc025Service replication', () => {
  it('commits when every replica reaches the same state, and records it in the log', async () => {
    const { engine } = makeEngine();
    ['a', 'b', 'c'].forEach((id) => engine.addReplica(sumReplica(id)));
    const result = await engine.submit(cmd(1, 5));
    assert.strictEqual(result.committed, true);
    assert.strictEqual(result.index, 1);
    assert.strictEqual(result.quorum, 2);
    assert.deepStrictEqual(result.agreed.sort(), ['a', 'b', 'c']);
    assert.strictEqual(result.digest, digestState({ sum: 5 }));
    assert.deepStrictEqual(result.outcomes, { a: 'agreed', b: 'agreed', c: 'agreed' });
    const log = engine.getLog();
    assert.strictEqual(log.length, 1);
    assert.strictEqual(log[0].committed, true);
    assert.strictEqual(log[0].command.id, 'c1');
  });

  it('computes the quorum as a majority of all registered replicas', () => {
    const { engine } = makeEngine();
    const sizes = [];
    for (const id of ['a', 'b', 'c', 'd', 'e']) {
      engine.addReplica(sumReplica(id));
      sizes.push(engine.quorum);
    }
    assert.deepStrictEqual(sizes, [1, 2, 2, 3, 3]);
  });

  it('applies commands in submission order on every replica, even when submitted at once', async () => {
    const { engine } = makeEngine();
    const seen = { a: [], b: [] };
    for (const id of ['a', 'b']) {
      engine.addReplica({
        id,
        async apply(command, index) {
          await new Promise((r) => setTimeout(r, id === 'a' ? 6 : 1)); // replica a is slower
          seen[id].push(`${index}:${command.id}`);
          return { last: command.id };
        },
      });
    }
    const results = await Promise.all([engine.submit(cmd(1)), engine.submit(cmd(2)), engine.submit(cmd(3))]);
    assert.deepStrictEqual(results.map((r) => r.index), [1, 2, 3]);
    assert.deepStrictEqual(seen.a, ['1:c1', '2:c2', '3:c3']);
    assert.deepStrictEqual(seen.b, ['1:c1', '2:c2', '3:c3']);
  });

  it('flags the replica whose state differs from the majority, and counts it', async () => {
    const { engine, metrics } = makeEngine();
    engine.addReplica(sumReplica('a'));
    engine.addReplica(sumReplica('b'));
    engine.addReplica(sumReplica('c', { drift: 1, noRestore: true }));
    const result = await engine.submit(cmd(1, 10));
    assert.strictEqual(result.committed, true);
    assert.deepStrictEqual(result.diverged, ['c']);
    assert.strictEqual(result.outcomes.c, 'diverged');
    assert.deepStrictEqual(result.resynced, []);
    assert.strictEqual(metrics.value('smr_divergence_total', { replica: 'c' }), 1);
    assert.strictEqual(metrics.value('smr_commands_total', { result: 'committed' }), 1);
  });

  it('restores a diverged replica from the committed state so the next command agrees again', async () => {
    const restored = [];
    const { engine } = makeEngine();
    engine.addReplica(sumReplica('a'));
    engine.addReplica(sumReplica('b'));
    const odd = sumReplica('c', { restored });
    let drift = true;
    engine.addReplica({
      id: 'c',
      async apply(command, index) {
        const state = await odd.apply(command, index);
        return drift ? { sum: state.sum + 1 } : state;
      },
      restore: odd.restore,
    });
    const first = await engine.submit(cmd(1, 4));
    assert.deepStrictEqual(first.diverged, ['c']);
    assert.deepStrictEqual(first.resynced, ['c']);
    assert.deepStrictEqual(restored, ['c']);
    drift = false;
    const second = await engine.submit(cmd(2, 4));
    assert.strictEqual(second.committed, true);
    assert.deepStrictEqual(second.diverged, []);
    assert.strictEqual(second.digest, digestState({ sum: 8 }));
  });

  it('does not restore when autoResync is off', async () => {
    const restored = [];
    const { engine } = makeEngine({ autoResync: false });
    engine.addReplica(sumReplica('a'));
    engine.addReplica(sumReplica('b'));
    engine.addReplica(sumReplica('c', { drift: 2, restored }));
    const result = await engine.submit(cmd(1));
    assert.deepStrictEqual(result.diverged, ['c']);
    assert.deepStrictEqual(restored, []);
  });

  it('reports a failed restore without failing the command', async () => {
    const { engine } = makeEngine();
    engine.addReplica(sumReplica('a'));
    engine.addReplica(sumReplica('b'));
    engine.addReplica({
      id: 'c',
      apply: () => ({ sum: 999 }),
      restore: () => {
        throw new Error('disk full');
      },
    });
    const result = await engine.submit(cmd(1));
    assert.strictEqual(result.committed, true);
    assert.deepStrictEqual(result.diverged, ['c']);
    assert.deepStrictEqual(result.resynced, []);
  });

  it('does not commit when no state has a quorum, and dead-letters the command', async () => {
    const { engine, metrics } = makeEngine();
    engine.addReplica(sumReplica('a', { drift: 0 }));
    engine.addReplica(sumReplica('b', { drift: 1 }));
    engine.addReplica(sumReplica('c', { drift: 2 }));
    const result = await engine.submit(cmd(1, 1));
    assert.strictEqual(result.committed, false);
    assert.strictEqual(result.digest, null);
    assert.deepStrictEqual(result.diverged, []);
    const letters = engine.getDeadLetters();
    assert.strictEqual(letters.length, 1);
    assert.strictEqual(letters[0].replicaId, '*');
    assert.match(letters[0].reason, /No quorum/);
    assert.strictEqual(metrics.value('smr_commands_total', { result: 'no_quorum' }), 1);
    assert.strictEqual(engine.getLog()[0].committed, false);
  });

  it('a single replica is its own quorum', async () => {
    const { engine } = makeEngine();
    engine.addReplica(sumReplica('only'));
    const result = await engine.submit(cmd(1, 3));
    assert.strictEqual(result.committed, true);
    assert.strictEqual(result.quorum, 1);
  });

  it('commits with a minority of replicas down, and does not once a majority is down', async () => {
    const { engine } = makeEngine({ maxRetries: 0 });
    engine.addReplica(sumReplica('a'));
    engine.addReplica(sumReplica('b'));
    engine.addReplica({ id: 'c', apply: () => { throw new Error('down'); } });
    const one = await engine.submit(cmd(1));
    assert.strictEqual(one.committed, true);
    assert.deepStrictEqual(one.failed, ['c']);

    const { engine: e2 } = makeEngine({ maxRetries: 0 });
    e2.addReplica(sumReplica('a'));
    e2.addReplica({ id: 'b', apply: () => { throw new Error('down'); } });
    e2.addReplica({ id: 'c', apply: () => { throw new Error('down'); } });
    const two = await e2.submit(cmd(1));
    assert.strictEqual(two.committed, false);
    assert.deepStrictEqual(two.failed.sort(), ['b', 'c']);
  });

  it('refuses invalid use: disabled, no replicas, bad command, duplicate replica', async () => {
    const { engine } = makeEngine();
    await assert.rejects(engine.submit(cmd(1)), /No replicas/);
    engine.addReplica(sumReplica('a'));
    assert.throws(() => engine.addReplica(sumReplica('a')), /already registered/);
    assert.throws(() => engine.addReplica({ id: '', apply: () => 1 }), /needs an id/);
    await assert.rejects(engine.submit({ id: '', type: 'x' }), TypeError);
    await assert.rejects(engine.submit({ id: 'x', type: '' }), TypeError);
    await assert.rejects(engine.submit(null), TypeError);
    engine.updateConfig({ enabled: false });
    await assert.rejects(engine.submit(cmd(1)), /disabled/);
  });

  it('keeps going after one command was rejected', async () => {
    const { engine, metrics } = makeEngine();
    engine.addReplica(sumReplica('a'));
    await assert.rejects(engine.submit({ id: '', type: 'x' }), TypeError);
    const ok = await engine.submit(cmd(1));
    assert.strictEqual(ok.committed, true);
    assert.strictEqual(metrics.value('smr_commands_total', { result: 'error' }), 1);
  });

  it('removes a replica and changes the quorum', () => {
    const { engine } = makeEngine();
    ['a', 'b', 'c'].forEach((id) => engine.addReplica(sumReplica(id)));
    assert.strictEqual(engine.removeReplica('c'), true);
    assert.strictEqual(engine.removeReplica('c'), false);
    assert.deepStrictEqual(engine.getReplicaIds(), ['a', 'b']);
    assert.strictEqual(engine.getBreakerState('c'), undefined);
    assert.strictEqual(engine.quorum, 2);
  });
});

// ---------------------------------------------------------------- resilience

describe('ArchSvc025Service retries, timeouts and circuit breaking', () => {
  it('retries a replica that fails now and then, backing off exponentially with jitter', async () => {
    const { engine, sleeps, metrics } = makeEngine({ maxRetries: 3, baseBackoffMs: 100, maxBackoffMs: 10_000 });
    let calls = 0;
    engine.addReplica({
      id: 'flaky',
      apply: () => {
        calls += 1;
        if (calls <= 3) throw new Error(`try ${calls}`);
        return { ok: true };
      },
    });
    const result = await engine.submit(cmd(1));
    assert.strictEqual(result.committed, true);
    assert.strictEqual(calls, 4);
    // random() is fixed just below 1, so each delay is just under its ceiling: 100, 200, 400.
    assert.deepStrictEqual(sleeps, [99, 199, 399]);
    assert.strictEqual(metrics.value('smr_replica_retries_total', { replica: 'flaky' }), 3);
    assert.strictEqual(engine.getDeadLetters().length, 0);
  });

  it('caps the backoff at maxBackoffMs and never waits a negative time', async () => {
    const { engine, sleeps } = makeEngine({ maxRetries: 4, baseBackoffMs: 100, maxBackoffMs: 250 }, { random: () => 0 });
    engine.addReplica({ id: 'x', apply: () => { throw new Error('no'); } });
    await engine.submit(cmd(1));
    assert.ok(sleeps.every((ms) => ms === 0));

    const { engine: e2, sleeps: s2 } = makeEngine({ maxRetries: 4, baseBackoffMs: 100, maxBackoffMs: 250 });
    e2.addReplica({ id: 'x', apply: () => { throw new Error('no'); } });
    await e2.submit(cmd(1));
    assert.deepStrictEqual(s2, [99, 199, 249, 249]);
  });

  it('dead-letters a command a replica could not apply, with the attempts and the reason', async () => {
    const { engine, metrics } = makeEngine({ maxRetries: 2 });
    engine.addReplica(sumReplica('a'));
    engine.addReplica({ id: 'b', apply: () => { throw new Error('connection reset'); } });
    engine.addReplica(sumReplica('c'));
    const result = await engine.submit(cmd(7));
    assert.deepStrictEqual(result.failed, ['b']);
    const [letter] = engine.getDeadLetters();
    assert.strictEqual(letter.replicaId, 'b');
    assert.strictEqual(letter.attempts, 3);
    assert.strictEqual(letter.reason, 'connection reset');
    assert.strictEqual(letter.command.id, 'c7');
    assert.strictEqual(metrics.value('smr_replica_failures_total', { replica: 'b' }), 1);
    assert.strictEqual(metrics.value('smr_dead_letters_total', { replica: 'b' }), 1);
  });

  it('treats a replica that never answers as failed once the timeout passes', async () => {
    const { engine } = makeEngine({ timeoutMs: 15, maxRetries: 0 });
    engine.addReplica(sumReplica('a'));
    engine.addReplica({ id: 'hang', apply: () => new Promise(() => {}) });
    const started = Date.now();
    const result = await engine.submit(cmd(1));
    assert.ok(Date.now() - started < 1000);
    assert.deepStrictEqual(result.failed, ['hang']);
    assert.match(engine.getDeadLetters()[0].reason, /did not answer within 15 ms/);
  });

  it('does not retry state that can never be compared', async () => {
    const { engine, sleeps } = makeEngine({ maxRetries: 3 });
    let calls = 0;
    engine.addReplica({ id: 'a', apply: () => { calls += 1; return () => 1; } });
    const result = await engine.submit(cmd(1));
    assert.strictEqual(calls, 1);
    assert.deepStrictEqual(sleeps, []);
    assert.deepStrictEqual(result.failed, ['a']);
    assert.strictEqual(result.committed, false);
  });

  it('opens a replica breaker after repeated failures, skips it, then trials it after the cooldown', async () => {
    const { engine, clock, metrics } = makeEngine({ maxRetries: 0, breakerFailureThreshold: 2, breakerCooldownMs: 1000 });
    let healthy = false;
    let calls = 0;
    engine.addReplica(sumReplica('a'));
    engine.addReplica(sumReplica('b'));
    engine.addReplica({
      id: 'c',
      apply: () => {
        calls += 1;
        if (!healthy) throw new Error('down');
        return { sum: 0 };
      },
    });
    await engine.submit(cmd(1));
    assert.strictEqual(engine.getBreakerState('c'), 'closed');
    await engine.submit(cmd(2));
    assert.strictEqual(engine.getBreakerState('c'), 'open');
    assert.strictEqual(metrics.value('smr_breaker_transitions_total', { replica: 'c', state: 'open' }), 1);
    assert.strictEqual(calls, 2);

    const skipped = await engine.submit(cmd(3));
    assert.deepStrictEqual(skipped.skipped, ['c']);
    assert.strictEqual(skipped.outcomes.c, 'skipped');
    assert.strictEqual(calls, 2); // not called while the breaker is open

    clock.advance(1000);
    assert.strictEqual(engine.getBreakerState('c'), 'half_open');
    healthy = true;
    const trial = await engine.submit(cmd(4, 0));
    assert.strictEqual(calls, 3);
    assert.strictEqual(engine.getBreakerState('c'), 'closed');
    assert.ok(trial.skipped.length === 0);
    assert.strictEqual(metrics.value('smr_breaker_transitions_total', { replica: 'c', state: 'closed' }), 1);
  });

  it('a failed trial after the cooldown opens the breaker again', async () => {
    const { engine, clock } = makeEngine({ maxRetries: 0, breakerFailureThreshold: 1, breakerCooldownMs: 500 });
    engine.addReplica(sumReplica('a'));
    engine.addReplica({ id: 'b', apply: () => { throw new Error('down'); } });
    engine.addReplica(sumReplica('c'));
    await engine.submit(cmd(1));
    assert.strictEqual(engine.getBreakerState('b'), 'open');
    clock.advance(500);
    await engine.submit(cmd(2));
    assert.strictEqual(engine.getBreakerState('b'), 'open');
    clock.advance(499);
    assert.strictEqual(engine.getBreakerState('b'), 'open');
  });

  it('drains the dead letters', async () => {
    const { engine } = makeEngine({ maxRetries: 0 });
    engine.addReplica(sumReplica('a'));
    engine.addReplica({ id: 'b', apply: () => { throw new Error('x'); } });
    engine.addReplica(sumReplica('c'));
    await engine.submit(cmd(1));
    assert.strictEqual(engine.drainDeadLetters().length, 1);
    assert.strictEqual(engine.getDeadLetters().length, 0);
  });

  it('returns copies of the log and the dead letters', async () => {
    const { engine } = makeEngine();
    engine.addReplica(sumReplica('a'));
    await engine.submit(cmd(1));
    engine.getLog()[0].committed = false;
    assert.strictEqual(engine.getLog()[0].committed, true);
  });
});

// ---------------------------------------------------------------- health

describe('ArchSvc025Service health check', () => {
  it('is healthy with no replicas and counts nothing yet', async () => {
    const status = await new ArchSvc025Service().execute();
    assert.strictEqual(status.healthy, true);
    assert.strictEqual(status.operationsProcessed, 0);
    assert.ok(status.lastExecutionTimestamp > 0);
    assert.match(status.details, /no replicas/);
  });

  it('is unhealthy when disabled', async () => {
    const status = await new ArchSvc025Service({ enabled: false }).execute();
    assert.strictEqual(status.healthy, false);
    assert.match(status.details, /disabled/);
  });

  it('is unhealthy once too few replicas are reachable for a quorum, and recovers', async () => {
    const { engine, clock } = makeEngine({ maxRetries: 0, breakerFailureThreshold: 1, breakerCooldownMs: 100 });
    engine.addReplica(sumReplica('a'));
    engine.addReplica({ id: 'b', apply: () => { throw new Error('down'); } });
    engine.addReplica({ id: 'c', apply: () => { throw new Error('down'); } });
    assert.strictEqual((await engine.execute()).healthy, true);
    await engine.submit(cmd(1));
    const down = await engine.execute();
    assert.strictEqual(down.healthy, false);
    assert.match(down.details, /1\/3 replicas reachable, quorum 2/);
    clock.advance(100); // both breakers can be tried again
    assert.strictEqual((await engine.execute()).healthy, true);
  });

  it('counts the commands it processed', async () => {
    const { engine } = makeEngine();
    engine.addReplica(sumReplica('a'));
    await engine.submit(cmd(1));
    await engine.submit(cmd(2));
    assert.strictEqual((await engine.execute()).operationsProcessed, 2);
  });
});

// ---------------------------------------------------------------- telemetry

describe('ArchSvc025Service telemetry', () => {
  function recordingTracer() {
    const spans = [];
    return {
      spans,
      startSpan(name, options) {
        const span = { name, attributes: { ...options?.attributes }, exceptions: [], ended: false };
        span.setAttribute = (k, v) => { span.attributes[k] = v; };
        span.recordException = (e) => { span.exceptions.push(e); };
        span.end = () => { span.ended = true; };
        spans.push(span);
        return span;
      },
    };
  }

  it('opens a span per command and per replica call, sets attributes and ends them all', async () => {
    const tracer = recordingTracer();
    const { engine } = makeEngine({}, { tracer });
    engine.addReplica(sumReplica('a'));
    engine.addReplica(sumReplica('b'));
    await engine.submit(cmd(1));
    const names = tracer.spans.map((s) => s.name).sort();
    assert.deepStrictEqual(names, ['smr.replica.apply', 'smr.replica.apply', 'smr.submit']);
    assert.ok(tracer.spans.every((s) => s.ended));
    const submit = tracer.spans.find((s) => s.name === 'smr.submit');
    assert.strictEqual(submit.attributes['smr.command.id'], 'c1');
    assert.strictEqual(submit.attributes['smr.committed'], true);
    assert.strictEqual(submit.attributes['smr.log.index'], 1);
  });

  it('records the exceptions a replica raised on its span', async () => {
    const tracer = recordingTracer();
    const { engine } = makeEngine({ maxRetries: 1 }, { tracer });
    engine.addReplica({ id: 'a', apply: () => { throw new Error('boom'); } });
    await engine.submit(cmd(1));
    const apply = tracer.spans.find((s) => s.name === 'smr.replica.apply');
    assert.strictEqual(apply.exceptions.length, 2);
    assert.strictEqual(apply.attributes['smr.attempts'], 2);
    assert.ok(apply.ended);
  });

  it('records the error and ends the span when a command is rejected', async () => {
    const tracer = recordingTracer();
    const { engine } = makeEngine({}, { tracer });
    engine.addReplica(sumReplica('a'));
    await assert.rejects(engine.submit({ id: '', type: 'x' }));
    // validation happens before a span is opened, so nothing is left open
    assert.ok(tracer.spans.every((s) => s.ended));
  });

  it('emits structured log events', async () => {
    const events = [];
    const { engine } = makeEngine({ maxRetries: 0 }, { logger: { log: (event, fields) => events.push({ event, ...fields }) } });
    engine.addReplica(sumReplica('a'));
    engine.addReplica(sumReplica('b'));
    engine.addReplica({ id: 'c', apply: () => { throw new Error('down'); } });
    await engine.submit(cmd(1));
    const kinds = events.map((e) => e.event);
    assert.ok(kinds.includes('smr.replica_failed'));
    assert.ok(kinds.includes('smr.submit'));
    const submit = events.find((e) => e.event === 'smr.submit');
    assert.strictEqual(submit.committed, true);
    assert.deepStrictEqual(submit.failed, ['c']);
  });

  it('renders counters in the Prometheus text format', async () => {
    const { engine, metrics } = makeEngine();
    engine.addReplica(sumReplica('a'));
    await engine.submit(cmd(1));
    const text = metrics.render();
    assert.match(text, /# HELP smr_commands_total /);
    assert.match(text, /# TYPE smr_commands_total counter/);
    assert.match(text, /smr_commands_total\{result="committed"\} 1\n/);
    assert.strictEqual(new InMemoryMetrics().render(), '');
  });

  it('escapes label values in the Prometheus text', () => {
    const metrics = new InMemoryMetrics();
    metrics.counter('c', 'help').inc({ name: 'a"b\\c\nd' });
    assert.match(metrics.render(), /c\{name="a\\"b\\\\c\\nd"\} 1/);
  });

  it('accepts a prom-client style counter and works without a tracer or logger', async () => {
    const calls = [];
    const metrics = { counter: (name) => ({ inc: (labels, value) => calls.push([name, labels, value]) }) };
    const engine = new ArchSvc025Service({}, { metrics });
    engine.addReplica(sumReplica('a'));
    await engine.submit(cmd(1));
    assert.ok(calls.some(([name]) => name === 'smr_commands_total'));
  });
});

// ---------------------------------------------------------------- determinism check

describe('findFirstNondeterminism', () => {
  const commands = [1, 2, 3, 4].map((n) => cmd(n, n));

  it('returns -1 for a deterministic machine', () => {
    const make = () => ({ initial: () => ({ sum: 0 }), apply: (s, c) => ({ sum: s.sum + c.payload }) });
    assert.strictEqual(findFirstNondeterminism(make, commands), -1);
    assert.strictEqual(findFirstNondeterminism(make, commands, 5), -1);
  });

  it('returns the index of the first command after which the copies disagree', () => {
    let calls = 0;
    const make = () => ({
      initial: () => ({ n: 0 }),
      apply: (s, c) => ({ n: c.payload === 3 ? ++calls : s.n + c.payload }),
    });
    assert.strictEqual(findFirstNondeterminism(make, commands), 2);
  });

  it('needs at least two runs', () => {
    const make = () => ({ initial: () => 0, apply: (s) => s });
    assert.throws(() => findFirstNondeterminism(make, commands, 1), RangeError);
    assert.throws(() => findFirstNondeterminism(make, commands, 2.5), RangeError);
  });

  it('returns -1 for an empty log', () => {
    const make = () => ({ initial: () => 0, apply: (s) => s });
    assert.strictEqual(findFirstNondeterminism(make, []), -1);
  });
});

// ---------------------------------------------------------------- bounded memory

describe('ArchSvc025Service memory', () => {
  it('keeps the log and the dead letters within the retention limit over 10,000 commands', async () => {
    const { engine } = makeEngine({ retention: 50, maxRetries: 0 });
    engine.addReplica(sumReplica('a'));
    engine.addReplica(sumReplica('b'));
    engine.addReplica({ id: 'c', apply: () => { throw new Error('down'); } });
    engine.updateConfig({ breakerFailureThreshold: 100_000 });
    for (let i = 1; i <= 10_000; i++) await engine.submit(cmd(i, 1));
    assert.strictEqual(engine.getLog().length, 50);
    assert.strictEqual(engine.getLog()[49].index, 10_000);
    assert.strictEqual(engine.getLog()[0].index, 9_951);
    assert.strictEqual(engine.getDeadLetters().length, 50);
    assert.strictEqual((await engine.execute()).operationsProcessed, 10_000);
  });
});
