import { Hono } from 'hono';
import { configuredItemIds, type ProxyBindings } from './config';
import { listItems, syncPluggy } from './pluggy-client';
import { consumeRateLimit, isValidAppToken } from './security';

const app = new Hono<{ Bindings: ProxyBindings }>();

app.use('/v1/*', async (context, next) => {
  context.header('Cache-Control', 'no-store');
  context.header('Vary', 'Origin');
  const origin = context.req.header('Origin');
  if (origin && (!context.env.ALLOWED_ORIGIN || origin !== context.env.ALLOWED_ORIGIN)) {
    return context.json({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
  }
  if (origin) {
    context.header('Access-Control-Allow-Origin', origin);
    context.header('Access-Control-Allow-Methods', 'GET, OPTIONS');
    context.header('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    context.header('Access-Control-Max-Age', '600');
  }
  if (context.req.method === 'OPTIONS') return context.body(null, 204);

  if (!isValidAppToken(context.req.header('Authorization'), context.env.APP_TOKEN)) {
    return context.json({ error: context.env.APP_TOKEN ? 'UNAUTHORIZED' : 'PROXY_NOT_CONFIGURED' }, context.env.APP_TOKEN ? 401 : 503);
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
