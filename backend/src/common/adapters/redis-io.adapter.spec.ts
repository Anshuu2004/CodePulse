import { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { RedisIoAdapter } from './redis-io.adapter';

describe('RedisIoAdapter CORS Configuration (#7482)', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    jest.restoreAllMocks();
  });

  it('replaces wildcard origin with ConfigService/CORS_ORIGINS validator and credentials: true', () => {
    const mockConfig = {
      get: jest.fn((key: string) => {
        if (key === 'CORS_ORIGINS') return 'https://ws.codepulse.dev';
        if (key === 'NODE_ENV') return 'production';
        return undefined;
      }),
    };
    const mockApp = {
      get: jest.fn().mockReturnValue(mockConfig),
    } as unknown as INestApplicationContext;

    const superSpy = jest
      .spyOn(IoAdapter.prototype, 'createIOServer')
      .mockReturnValue({} as any);

    const adapter = new RedisIoAdapter(mockApp);
    adapter.createIOServer(3001);

    expect(superSpy).toHaveBeenCalledTimes(1);
    const passedOptions = superSpy.mock.calls[0][1] as any;
    expect(passedOptions.cors.origin).not.toBe('*');
    expect(typeof passedOptions.cors.origin).toBe('function');
    expect(passedOptions.cors.credentials).toBe(true);

    const checkOrigin = (origin?: string): boolean | undefined => {
      let allowed: boolean | undefined;
      passedOptions.cors.origin(origin, (_err: Error | null, ok?: boolean) => {
        allowed = ok;
      });
      return allowed;
    };

    expect(checkOrigin('https://ws.codepulse.dev')).toBe(true);
    expect(checkOrigin('https://code-pulse-three.vercel.app')).toBe(true);
    expect(checkOrigin('https://evil.example.com')).toBe(false);
    expect(checkOrigin('http://localhost:3000')).toBe(false);
  });

  it('allows localhost origins in non-production environments', () => {
    process.env.NODE_ENV = 'development';
    const mockApp = {
      get: jest.fn(() => undefined),
    } as unknown as INestApplicationContext;

    const adapter = new RedisIoAdapter(mockApp);
    let allowed: boolean | undefined;
    adapter.validateOrigin('http://localhost:3000', (_err, ok) => {
      allowed = ok;
    });
    expect(allowed).toBe(true);
  });
});
