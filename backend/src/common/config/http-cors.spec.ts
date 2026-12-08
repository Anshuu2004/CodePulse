import { isAllowedHttpOrigin } from './http-cors';

describe('HTTP CORS Origin Validation (#7481)', () => {
  it('blocks localhost origins when NODE_ENV=production', () => {
    expect(isAllowedHttpOrigin('http://localhost:3000', 'production')).toBe(false);
    expect(isAllowedHttpOrigin('http://localhost:9999', 'production')).toBe(false);
    expect(isAllowedHttpOrigin('https://code-pulse-three.vercel.app', 'production')).toBe(true);
    expect(isAllowedHttpOrigin('https://code-pulse-preview.vercel.app', 'production')).toBe(true);
    expect(isAllowedHttpOrigin('https://custom.codepulse.io', 'production', 'https://custom.codepulse.io')).toBe(true);
    expect(isAllowedHttpOrigin('https://evil.example.com', 'production')).toBe(false);
  });

  it('permits localhost origins in non-production environments', () => {
    expect(isAllowedHttpOrigin('http://localhost:3000', 'development')).toBe(true);
    expect(isAllowedHttpOrigin('http://localhost:5173', 'test')).toBe(true);
    expect(isAllowedHttpOrigin(undefined, 'production')).toBe(true);
  });
});
