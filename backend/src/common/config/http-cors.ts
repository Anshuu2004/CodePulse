const VERCEL_PREVIEW_PATTERN = /^https:\/\/code-pulse(-[a-zA-Z0-9-]+)?\.vercel\.app$/;
const LOCALHOST_PATTERN = /^http:\/\/localhost:\d+$/;

export function isAllowedHttpOrigin(
  origin: string | undefined,
  nodeEnv: string | undefined = process.env.NODE_ENV,
  frontendUrl: string | undefined = process.env.FRONTEND_URL,
): boolean {
  if (!origin) {
    return true;
  }

  const isProd = nodeEnv === 'production';
  const allowedOrigins = [
    'https://code-pulse-three.vercel.app',
    ...(isProd ? [] : ['http://localhost:3000', 'http://localhost:3001']),
    frontendUrl,
  ].filter(Boolean) as string[];

  if (
    allowedOrigins.includes(origin) ||
    origin === 'https://code-pulse-three.vercel.app' ||
    VERCEL_PREVIEW_PATTERN.test(origin) ||
    (!isProd && LOCALHOST_PATTERN.test(origin))
  ) {
    return true;
  }

  return false;
}
