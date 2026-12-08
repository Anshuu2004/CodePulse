import { ModelFallbackService } from './model-fallback.service';

describe('ModelFallbackService (#7553)', () => {
  it('routes to local fallback model on outage or high latency and tracks failures', () => {
    const fallback = new ModelFallbackService();

    const primary = fallback.selectModel({ primaryUp: true, latencyP99Ms: 500 });
    expect(primary.isFallback).toBe(false);
    expect(primary.provider).toBe('anthropic');

    const degraded = fallback.selectModel({ primaryUp: false, latencyP99Ms: 500 });
    expect(degraded.isFallback).toBe(true);
    expect(degraded.provider).toBe('local-llama3');

    const highLatency = fallback.selectModel({ primaryUp: true, latencyP99Ms: 5000 });
    expect(highLatency.isFallback).toBe(true);

    expect(fallback.recordFailure('anthropic')).toBe(1);
    expect(fallback.recordFailure('anthropic')).toBe(2);
  });
});
