import { DisruptorRingBuffer, type WaitStrategyMode } from './disruptor-ring-buffer';

describe('DisruptorRingBuffer (SharedArrayBuffer Lock-Free Ring Buffer #7552)', () => {
  it('initializes with next power-of-two capacity and SharedArrayBuffer header', () => {
    const buffer = new DisruptorRingBuffer(1000);
    expect(buffer.capacity).toBe(1024);
    expect(buffer.getRawSharedBuffer()).toBeInstanceOf(SharedArrayBuffer);
    expect(buffer.getPublishedSequence()).toBe(-1);
    expect(buffer.getConsumerSequence()).toBe(-1);

    const minBuffer = new DisruptorRingBuffer(1);
    expect(minBuffer.capacity).toBe(2);

    const exactBuffer = new DisruptorRingBuffer(65536);
    expect(exactBuffer.capacity).toBe(65536);
  });

  it('publishes and consumes primitive events in deterministic sequence order', () => {
    const buffer = new DisruptorRingBuffer(16, 'Yielding');
    const ts0 = 1_700_000_000_123;
    const ts1 = 1_700_000_000_456;
    const ts2 = 1_700_000_000_789;

    expect(buffer.tryPublishPrimitive(101, 1, 42, ts0)).toBe(0);
    expect(buffer.tryPublishPrimitive(101, 2, 99, ts1)).toBe(1);
    expect(buffer.tryPublishPrimitive(202, 3, 7, ts2)).toBe(2);
    expect(buffer.getPublishedSequence()).toBe(2);

    const events = buffer.drainBatch();
    expect(events).toHaveLength(3);
    expect(events[0]).toEqual({
      sequence: 0,
      roomCode: 101,
      eventCode: 1,
      payloadValue: 42,
      timestampUs: ts0,
    });
    expect(events[1]).toEqual({
      sequence: 1,
      roomCode: 101,
      eventCode: 2,
      payloadValue: 99,
      timestampUs: ts1,
    });
    expect(events[2]).toEqual({
      sequence: 2,
      roomCode: 202,
      eventCode: 3,
      payloadValue: 7,
      timestampUs: ts2,
    });
    expect(buffer.getConsumerSequence()).toBe(2);
    expect(buffer.drainBatch()).toEqual([]);
  });

  it('enforces ring-full backpressure and wraps around via bitwise masking', () => {
    const buffer = new DisruptorRingBuffer(4, 'Sleeping', 1);

    for (let i = 0; i < 4; i++) {
      expect(buffer.tryPublishPrimitive(1, i, i * 10, 1000 + i)).toBe(i);
    }

    // Buffer is full (4 unconsumed slots); producer returns -1 instead of overwriting
    expect(buffer.tryPublishPrimitive(1, 99, 999, 2000)).toBe(-1);

    const firstDrain = buffer.drainBatch(2);
    expect(firstDrain.map((e) => e.payloadValue)).toEqual([0, 10]);
    expect(buffer.getConsumerSequence()).toBe(1);

    // Wraps around into freed slots 0 and 1
    expect(buffer.tryPublishPrimitive(1, 4, 40, 1004)).toBe(4);
    expect(buffer.tryPublishPrimitive(1, 5, 50, 1005)).toBe(5);

    const secondDrain = buffer.drainBatch(4);
    expect(secondDrain.map((e) => e.payloadValue)).toEqual([20, 30, 40, 50]);
    expect(buffer.getConsumerSequence()).toBe(5);
  });

  it('supports all wait strategy modes and processes 100,000 events at high throughput', () => {
    const modes: WaitStrategyMode[] = ['BusySpin', 'Yielding', 'Sleeping'];
    for (const mode of modes) {
      const b = new DisruptorRingBuffer(8, mode, 1);
      expect(b.tryPublishPrimitive(1, 1, 1, 100)).toBe(0);
      expect(b.drainBatch(1)).toHaveLength(1);
    }

    const totalEvents = 100_000;
    const buffer = new DisruptorRingBuffer(131072, 'BusySpin');
    let mismatches = 0;
    const start = performance.now();
    for (let i = 0; i < totalEvents; i++) {
      const seq = buffer.tryPublishPrimitive(1, 1, i, i);
      if (seq !== i) mismatches++;
    }
    let drained = 0;
    while (drained < totalEvents) {
      const batch = buffer.drainBatch(4096);
      if (batch.length === 0) break;
      drained += batch.length;
    }
    const elapsedMs = Math.max(0.01, performance.now() - start);
    expect(mismatches).toBe(0);
    expect(drained).toBe(totalEvents);
    expect(elapsedMs).toBeLessThan(2000);
  });
});
