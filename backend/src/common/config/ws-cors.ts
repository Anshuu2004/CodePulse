export type WsCorsCallback = (err: Error | null, allow?: boolean) => void;

const DEFAULT_ALLOWED_ORIGINS = [
  'https://code-pulse-three.vercel.app',
];

const VERCEL_PREVIEW_PATTERN = /^https:\/\/code-pulse(-[a-zA-Z0-9-]+)?\.vercel\.app$/;
const LOCALHOST_PATTERN = /^http:\/\/localhost:\d+$/;

export function getAllowedWsOrigins(): string[] {
  const envCorsOrigins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

  const devDefaults =
    process.env.NODE_ENV === 'production'
      ? []
      : ['http://localhost:3000', 'http://localhost:3001'];

  return Array.from(
    new Set(
      [
        ...DEFAULT_ALLOWED_ORIGINS,
        ...devDefaults,
        process.env.FRONTEND_URL || '',
        ...envCorsOrigins,
      ].filter(Boolean),
    ),
  );
}

export function validateWsCorsOrigin(
  origin: string | undefined,
  callback: WsCorsCallback,
): void {
  if (!origin) {
    callback(null, true);
    return;
  }

  const allowedOrigins = getAllowedWsOrigins();
  if (
    allowedOrigins.includes(origin) ||
    VERCEL_PREVIEW_PATTERN.test(origin) ||
    (process.env.NODE_ENV !== 'production' && LOCALHOST_PATTERN.test(origin))
  ) {
    callback(null, true);
    return;
  }

  callback(null, false);
}

export const WS_CORS_OPTIONS = {
  origin: validateWsCorsOrigin,
  credentials: true,
};
