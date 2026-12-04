const TOKEN_MAX_BYTES = 256;
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 30;
const rateLimits = new Map<string, { startedAt: number; count: number }>();

export function isValidAppToken(authorization: string | undefined, expectedToken: string | undefined): boolean {
  if (!expectedToken) return false;
  const actual = authorization?.startsWith('Bearer ') ? authorization.slice(7) : '';
  const encoder = new TextEncoder();
  const expectedBytes = encoder.encode(expectedToken);
  const actualBytes = encoder.encode(actual);
  let difference = expectedBytes.length ^ actualBytes.length;
  if (expectedBytes.length < 24 || expectedBytes.length > TOKEN_MAX_BYTES || actualBytes.length > TOKEN_MAX_BYTES) difference |= 1;
  for (let index = 0; index < TOKEN_MAX_BYTES; index += 1) {
    difference |= (expectedBytes[index] ?? 0) ^ (actualBytes[index] ?? 0);
  }
  return difference === 0;
}

export function consumeRateLimit(key: string, now = Date.now()): boolean {
  const current = rateLimits.get(key);
  if (!current || now - current.startedAt >= WINDOW_MS) {
    rateLimits.set(key, { startedAt: now, count: 1 });
    if (rateLimits.size > 1000) {
      for (const [entryKey, entry] of rateLimits) if (now - entry.startedAt >= WINDOW_MS) rateLimits.delete(entryKey);
    }
    return true;
  }
  current.count += 1;
  return current.count <= MAX_REQUESTS_PER_WINDOW;
}

export function resetRateLimitsForTest(): void { rateLimits.clear(); }
