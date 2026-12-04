import { Hono } from 'hono';
import { configuredItemIds, type ProxyBindings } from './config';
import { listItems, syncPluggy } from './pluggy-client';
import { consumeRateLimit, isValidAppToken } from './security';

const app = new Hono<{ Bindings: ProxyBindings }>();

app.use('/v1/*', async (context, next) => {
  context.header('Cache-Control', 'no-store');
  context.header('Vary', 'Origin');
  const origin = context.req.header('Origin');
  const allowedOrigins = (context.env.ALLOWED_ORIGIN ?? 'http://localhost:5173,https://gestaofibrn-cmd.github.io').split(',').map((value) => value.trim()).filter(Boolean);
  if (origin && !allowedOrigins.includes(origin)) {
    return context.json({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
  }
  if (origin) {
    context.header('Access-Control-Allow-Origin', origin);
    context.header('Access-Control-Allow-Methods', 'GET, OPTIONS');
    context.header('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    context.header('Access-Control-Max-Age', '600');
  }
  if (context.req.method === 'OPTIONS') return context.body(null, 204);

  const legacyTokenValid = isValidAppToken(context.req.header('Authorization'), context.env.APP_TOKEN);
  if (!legacyTokenValid && !(await isAuthorizedFinanceUser(context.req.header('Authorization'), context.env))) {
    const configured = Boolean(context.env.APP_TOKEN || (context.env.SUPABASE_URL && context.env.SUPABASE_PUBLISHABLE_KEY && context.env.FINANCE_OWNER_USER_ID));
    return context.json({ error: configured ? 'UNAUTHORIZED' : 'PROXY_NOT_CONFIGURED' }, configured ? 401 : 503);
  }
  const ip = context.req.header('CF-Connecting-IP') ?? 'unknown';
  if (!consumeRateLimit(ip)) {
    context.header('Retry-After', '60');
    return context.json({ error: 'RATE_LIMITED', retryAfterSeconds: 60 }, 429);
  }
  await next();
});

app.get('/v1/health', (context) => context.json({ ok: true, service: 'financas-proxy' }));

app.get('/v1/items', async (context) => {
  let itemIds: string[];
  try { itemIds = configuredItemIds(context.env); }
  catch (error) { return context.json({ error: 'INVALID_PROXY_CONFIGURATION', message: safeMessage(error) }, 500); }
  const result = await listItems(context.env, itemIds);
  return context.json({ fetchedAt: new Date().toISOString(), ...result });
});

app.get('/v1/sync', async (context) => {
  let itemIds: string[];
  try { itemIds = configuredItemIds(context.env); }
  catch (error) { return context.json({ error: 'INVALID_PROXY_CONFIGURATION', message: safeMessage(error) }, 500); }
  const since = context.req.query('since') ?? defaultSince();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(since) || !validDate(since)) {
    return context.json({ error: 'INVALID_SINCE', message: 'Use a data no formato AAAA-MM-DD.' }, 400);
  }
  const result = await syncPluggy(context.env, itemIds, since);
  return context.json(result);
});

app.notFound((context) => context.json({ error: 'ROUTE_NOT_FOUND' }, 404));

export default app;

function safeMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Verifique as configurações do proxy.';
}
function validDate(value: string): boolean {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() + 1 === month && date.getUTCDate() === day;
}
function defaultSince(): string {
  const date = new Date(); date.setUTCDate(date.getUTCDate() - 200);
  return date.toISOString().slice(0, 10);
}

async function isAuthorizedFinanceUser(authorization: string | undefined, env: ProxyBindings): Promise<boolean> {
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token || !env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY || !env.FINANCE_OWNER_USER_ID) return false;
  try {
    const response = await fetch(`${env.SUPABASE_URL.replace(/\/$/, '')}/auth/v1/user`, {
      headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${token}` },
    });
    if (!response.ok) return false;
    const user = await response.json() as { id?: string };
    return user.id === env.FINANCE_OWNER_USER_ID;
  } catch {
    return false;
  }
}
