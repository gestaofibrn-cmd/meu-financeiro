import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import app from './index';
import { clearApiKeyCacheForTest } from './pluggy-client';
import { resetRateLimitsForTest } from './security';

const API = 'https://api.pluggy.ai';
const ITEM_A = '11111111-1111-4111-8111-111111111111';
const ITEM_B = '22222222-2222-4222-8222-222222222222';
const AUTH = 'Bearer app-token-example-012345678901234567890123456789';
const env = { APP_TOKEN: 'app-token-example-012345678901234567890123456789', ALLOWED_ORIGIN: 'https://finance.example', CLIENT_ID: 'client-id', CLIENT_SECRET: 'client-secret-must-stay-server-side', ITEM_IDS: ITEM_A };
const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());
beforeEach(() => { clearApiKeyCacheForTest(); resetRateLimitsForTest(); server.resetHandlers(); });
afterEach(() => vi.restoreAllMocks());

function authorized(path: string, origin = 'https://finance.example') {
  return app.request(path, { headers: { Authorization: AUTH, Origin: origin } }, env);
}
function page(results: unknown[] = []) { return HttpResponse.json({ page: 1, total: results.length, totalPages: 1, results }); }

describe('proxy local da Pluggy', () => {
  it('protege o health check e configura CORS apenas para a origem permitida', async () => {
    const denied = await app.request('/v1/health', { headers: { Origin: 'https://evil.example' } }, env);
    expect(denied.status).toBe(403);
    await expect(denied.json()).resolves.toEqual({ error: 'ORIGIN_NOT_ALLOWED' });

    const unauthorized = await app.request('/v1/health', { headers: { Origin: 'https://finance.example' } }, env);
    expect(unauthorized.status).toBe(401);
    const response = await authorized('/v1/health');
    expect(response.status).toBe(200);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('https://finance.example');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    await expect(response.json()).resolves.toEqual({ ok: true, service: 'financas-proxy' });
  });

  it('limita os pedidos por IP e exige token de app com comparação de tamanho fixo', async () => {
    const authorizedHeaders = { Authorization: AUTH, 'CF-Connecting-IP': '192.0.2.5' };
    for (let index = 0; index < 30; index += 1) {
      expect((await app.request('/v1/health', { headers: authorizedHeaders }, env)).status).toBe(200);
    }
    const limited = await app.request('/v1/health', { headers: authorizedHeaders }, env);
    expect(limited.status).toBe(429);
    expect(limited.headers.get('Retry-After')).toBe('60');
  });

  it('lista apenas campos seguros do item e conserva falha isolada por item', async () => {
    server.use(
      http.post(`${API}/auth`, () => HttpResponse.json({ apiKey: 'pluggy-api-key-private' })),
      http.get(`${API}/items/${ITEM_A}`, () => HttpResponse.json({
        id: ITEM_A, status: 'LOGIN_ERROR', executionStatus: 'LOGIN_ERROR', lastUpdatedAt: '2026-12-01T12:00:00.000Z',
        consentExpiresAt: '2026-11-30T00:00:00.000Z', connector: { name: 'Banco Exemplo', imageUrl: 'https://img.example/bank.png' },
        error: { code: 'USER_AUTHORIZATION_EXPIRED', message: 'renovar acesso', clientSecret: 'do-not-leak' }, clientSecret: 'do-not-leak',
      })),
      http.get(`${API}/items/${ITEM_B}`, () => HttpResponse.json({ codeDescription: 'ITEM_NOT_FOUND' }, { status: 404 })),
    );
    const response = await app.request('/v1/items', { headers: { Authorization: AUTH } }, { ...env, ITEM_IDS: `${ITEM_A},${ITEM_B}` });
    const body = await response.json() as { items: Array<Record<string, unknown>>; errors: Array<Record<string, unknown>> };
    expect(response.status).toBe(200);
    expect(body.items).toEqual([{ id: ITEM_A, status: 'LOGIN_ERROR', executionStatus: 'LOGIN_ERROR', lastUpdatedAt: '2026-12-01T12:00:00.000Z', consentExpiresAt: '2026-11-30T00:00:00.000Z', connector: { name: 'Banco Exemplo', imageUrl: 'https://img.example/bank.png' }, error: { code: 'USER_AUTHORIZATION_EXPIRED', message: 'A autorização expirou. Renove o acesso no MeuPluggy.' } }]);
    expect(body.errors).toContainEqual({ itemId: ITEM_B, resource: 'item', code: 'ITEM_NOT_FOUND' });
    expect(JSON.stringify(body)).not.toContain('do-not-leak');
    expect(JSON.stringify(body)).not.toContain('pluggy-api-key-private');
  });

  it('renova a API key após 401 e segue a paginação cursor-based sem duplicar a chamada de auth', async () => {
    let authCalls = 0;
    let accountCalls = 0;
    const transactionQueries: string[] = [];
    server.use(
      http.post(`${API}/auth`, () => { authCalls += 1; return HttpResponse.json({ apiKey: `key-${authCalls}` }); }),
      http.get(`${API}/items/${ITEM_A}`, () => HttpResponse.json({ id: ITEM_A, status: 'UPDATED', executionStatus: 'SUCCESS', connector: { name: 'Banco Exemplo' } })),
      http.get(`${API}/accounts`, ({ request }) => {
        expect(new URL(request.url).searchParams.get('pageSize')).toBe('500');
        accountCalls += 1;
        if (accountCalls === 1) return HttpResponse.json({ codeDescription: 'API_KEY_EXPIRED' }, { status: 401 });
        return page([{ id: 'account-1', itemId: ITEM_A, name: 'Conta corrente', type: 'BANK', subtype: 'CHECKING_ACCOUNT', balance: 300, currencyCode: 'BRL', number: '1234567890123456' }]);
      }),
      http.get(`${API}/investments`, () => page()),
      http.get(`${API}/loans`, ({ request }) => { expect(new URL(request.url).searchParams.has('page')).toBe(false); return page(); }),
      http.get(`${API}/v2/transactions`, ({ request }) => {
        const url = new URL(request.url); transactionQueries.push(url.search);
        if (url.searchParams.has('after')) return HttpResponse.json({ results: [{ id: 'tx-2', accountId: 'account-1' }], next: null });
        return HttpResponse.json({ results: [{ id: 'tx-1', accountId: 'account-1' }], next: '?accountId=account-1&after=cursor%2B2' });
      }),
    );
    const response = await app.request('/v1/sync?since=2026-11-24', { headers: { Authorization: AUTH } }, env);
    const body = await response.json() as { accounts: unknown[]; transactions: unknown[]; errors: unknown[] };
    expect(response.status).toBe(200);
    expect(authCalls).toBe(2);
    expect(body.accounts).toHaveLength(1);
    expect(body.accounts[0]).toMatchObject({ number: '•••• 3456' });
    expect(body.transactions).toHaveLength(2);
    expect(transactionQueries[0]).toContain('dateFrom=2026-11-24');
    expect(transactionQueries[1]).toContain('after=cursor%2B2');
    expect(body.errors).toEqual([]);
    expect(JSON.stringify(body)).not.toContain('client-secret-must-stay-server-side');
    expect(JSON.stringify(body)).not.toContain('1234567890123456');
  });

  it('mantém o resultado parcial se um produto de um item falhar', async () => {
    server.use(
      http.post(`${API}/auth`, () => HttpResponse.json({ apiKey: 'private-key' })),
      http.get(`${API}/items/${ITEM_A}`, () => HttpResponse.json({ id: ITEM_A, status: 'UPDATED', executionStatus: 'PARTIAL_SUCCESS', connector: { name: 'Banco Exemplo' } })),
      http.get(`${API}/accounts`, () => page([{ id: 'card-1', itemId: ITEM_A, type: 'CREDIT', subtype: 'CREDIT_CARD', name: 'Cartão', balance: 50, currencyCode: 'BRL' }])),
      http.get(`${API}/investments`, () => HttpResponse.json({ codeDescription: 'PRODUCT_UNAVAILABLE' }, { status: 500 })),
      http.get(`${API}/loans`, () => page()),
      http.get(`${API}/bills`, () => page([{ id: 'bill-1', totalAmount: 50 }])),
      http.get(`${API}/v2/transactions`, () => HttpResponse.json({ results: [], next: null })),
    );
    const response = await app.request('/v1/sync', { headers: { Authorization: AUTH } }, env);
    const body = await response.json() as { accounts: unknown[]; creditBills: unknown[]; errors: unknown[] };
    expect(response.status).toBe(200);
    expect(body.accounts).toHaveLength(1);
    expect(body.creditBills).toHaveLength(1);
    expect(body.errors).toContainEqual({ itemId: ITEM_A, resource: 'investments', code: 'PRODUCT_UNAVAILABLE' });
  });

  it('valida since e IDs antes de consultar Pluggy', async () => {
    const invalidDate = await authorized('/v1/sync?since=2026-02-30');
    expect(invalidDate.status).toBe(400);
    const invalidIds = await app.request('/v1/items', { headers: { Authorization: AUTH } }, { ...env, ITEM_IDS: 'bad-id' });
    expect(invalidIds.status).toBe(500);
  });
});
