import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

describe('Service Worker Typed Events (#7614)', () => {
  const listeners = new Map<string, Array<(event: unknown) => void>>();
  let mockClients: Array<{ postMessage: ReturnType<typeof vi.fn> }>;
  let skipWaitingMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    listeners.clear();
    mockClients = [{ postMessage: vi.fn() }, { postMessage: vi.fn() }];
    skipWaitingMock = vi.fn().mockResolvedValue(undefined);

    vi.stubGlobal('self', {
      addEventListener: vi.fn((type: string, handler: (event: unknown) => void) => {
        const list = listeners.get(type) ?? [];
        list.push(handler);
        listeners.set(type, list);
      }),
      skipWaiting: skipWaitingMock,
      clients: {
        claim: vi.fn().mockResolvedValue(undefined),
        matchAll: vi.fn().mockResolvedValue(mockClients),
      },
    });

    vi.resetModules();
    await import('./service-worker');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('handles typed sync events for codepulse-mutation-sync', async () => {
    const syncHandlers = listeners.get('sync') ?? [];
    expect(syncHandlers.length).toBeGreaterThanOrEqual(1);

    const promises: Promise<unknown>[] = [];
    syncHandlers[0]({
      tag: 'codepulse-mutation-sync',
      lastChance: false,
      waitUntil: (p: Promise<unknown>) => promises.push(p),
    });

    await Promise.all(promises);
    for (const client of mockClients) {
      expect(client.postMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'TRIGGER_BACKGROUND_SYNC',
          timestamp: expect.any(Number),
        }),
      );
    }
  });

  it('handles typed SKIP_WAITING message events', () => {
    const msgHandlers = listeners.get('message') ?? [];
    expect(msgHandlers.length).toBeGreaterThanOrEqual(1);

    msgHandlers[0]({
      data: { type: 'SKIP_WAITING' },
      waitUntil: vi.fn(),
    });

    expect(skipWaitingMock).toHaveBeenCalledTimes(1);
  });
});
