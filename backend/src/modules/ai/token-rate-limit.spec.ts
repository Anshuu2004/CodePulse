import { TokenRateLimitService } from './token-rate-limit.service';

describe('TokenRateLimitService (#7553)', () => {
  it('enforces per-tier token budgets and records completions', () => {
    const limiter = new TokenRateLimitService();

    const ok = limiter.checkAndConsume('user-1', 1000, 'FREE');
    expect(ok).toEqual({ allowed: true, remaining: 49000 });

    limiter.recordCompletion('user-1', 250);
    expect(limiter.getBucket('user-1')?.completionTokens).toBe(250);

    const overBudget = limiter.checkAndConsume('user-1', 100000, 'FREE');
    expect(overBudget.allowed).toBe(false);
    expect(limiter.getBucket('missing')).toBeNull();
  });
});
