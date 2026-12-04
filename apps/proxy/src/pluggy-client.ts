import { PLUGGY_BASE_URL, type ProxyBindings } from './config';

interface Page<T> { results?: T[]; totalPages?: number; next?: string | null; }
interface PluggyAuthResponse { apiKey?: string; }
interface PluggyErrorBody { code?: string; codeDescription?: string; message?: string; }

export interface SafeItem {
  id: string;
  status?: string;
  executionStatus?: string;
  connector?: { name?: string; imageUrl?: string };
  lastUpdatedAt?: string | null;
  consentExpiresAt?: string | null;
  error?: { code?: string; message?: string } | null;
}

export interface SyncError { itemId: string; resource: string; code: string; }
export interface SyncPackage {
  fetchedAt: string;
  items: SafeItem[];
  accounts: Array<Record<string, unknown>>;
  transactions: Array<Record<string, unknown>>;
  investments: Array<Record<string, unknown>>;
  loans: Array<Record<string, unknown>>;
  creditBills: Array<Record<string, unknown>>;
  errors: SyncError[];
}

let cachedApiKey: string | undefined;
let apiKeyExpiresAt = 0;
let authRequest: Promise<string> | undefined;

export function clearApiKeyCacheForTest(): void {
  cachedApiKey = undefined; apiKeyExpiresAt = 0; authRequest = undefined;
}

async function getApiKey(env: ProxyBindings, force = false): Promise<string> {
  if (!env.CLIENT_ID || !env.CLIENT_SECRET) throw new PluggyError('PROXY_NOT_CONFIGURED');
  if (!force && cachedApiKey && Date.now() < apiKeyExpiresAt) return cachedApiKey;
  if (authRequest) return authRequest;
  authRequest = (async () => {
    let response: Response;
    try {
      response = await fetch(`${PLUGGY_BASE_URL}/auth`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId: env.CLIENT_ID, clientSecret: env.CLIENT_SECRET }),
        signal: AbortSignal.timeout(12_000),
        cache: 'no-store',
      });
    } catch {
      throw new PluggyError('PLUGGY_UNAVAILABLE');
    }
    if (!response.ok) throw new PluggyError(response.status === 401 ? 'PLUGGY_AUTH_REJECTED' : `PLUGGY_AUTH_${response.status}`);
    const result = await response.json() as PluggyAuthResponse;
    if (!result.apiKey) throw new PluggyError('PLUGGY_AUTH_INVALID_RESPONSE');
    cachedApiKey = result.apiKey;
    // Pluggy documents a two-hour lifetime; discard a little early to avoid edge races.
    apiKeyExpiresAt = Date.now() + 118 * 60_000;
    return result.apiKey;
  })();
  try { return await authRequest; } finally { authRequest = undefined; }
}

async function pluggyJson<T>(env: ProxyBindings, path: string, params?: URLSearchParams, retried = false): Promise<T> {
  const apiKey = await getApiKey(env, retried);
  const url = new URL(path, PLUGGY_BASE_URL);
  if (params) url.search = params.toString();
  let response: Response;
  try {
    response = await fetch(url, { headers: { 'X-API-KEY': apiKey }, signal: AbortSignal.timeout(12_000), cache: 'no-store' });
  } catch {
    throw new PluggyError('PLUGGY_UNAVAILABLE');
  }
  if (response.status === 401 && !retried) {
    cachedApiKey = undefined; apiKeyExpiresAt = 0;
    return pluggyJson<T>(env, path, params, true);
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as PluggyErrorBody;
    throw new PluggyError(body.codeDescription || body.code || `PLUGGY_${response.status}`);
  }
  return await response.json() as T;
}

async function getItem(env: ProxyBindings, itemId: string): Promise<SafeItem> {
  const raw = await pluggyJson<Record<string, unknown>>(env, `/items/${encodeURIComponent(itemId)}`);
  const connector = raw.connector && typeof raw.connector === 'object' ? raw.connector as Record<string, unknown> : undefined;
  const error = raw.error && typeof raw.error === 'object' ? raw.error as Record<string, unknown> : undefined;
  return {
    id: itemId,
    status: stringOrUndefined(raw.status),
    executionStatus: stringOrUndefined(raw.executionStatus),
    connector: connector ? { name: stringOrUndefined(connector.name), imageUrl: stringOrUndefined(connector.imageUrl) } : undefined,
    lastUpdatedAt: stringOrNull(raw.lastUpdatedAt),
    consentExpiresAt: stringOrNull(raw.consentExpiresAt),
    error: error ? { code: stringOrUndefined(error.code), message: safeItemErrorMessage(error.code) } : null,
  };
}

async function getPagedResults<T>(env: ProxyBindings, path: string, baseParams: URLSearchParams): Promise<T[]> {
  const results: T[] = [];
  let page = 1;
  while (page <= 1000) {
    const params = new URLSearchParams(baseParams);
    params.set('page', String(page)); params.set('pageSize', '500');
    const response = await pluggyJson<Page<T>>(env, path, params);
    results.push(...(response.results ?? []));
    if (!response.totalPages || page >= response.totalPages) return results;
    page += 1;
  }
  throw new PluggyError('PAGINATION_LIMIT_REACHED');
}

async function getTransactions(env: ProxyBindings, accountId: string, since: string): Promise<Record<string, unknown>[]> {
  const baseParams = new URLSearchParams({ accountId, dateFrom: since });
  let url = new URL('/v2/transactions', PLUGGY_BASE_URL);
  url.search = baseParams.toString();
  const results: Record<string, unknown>[] = [];
  for (let page = 0; page < 1000; page += 1) {
    const response = await pluggyJson<Page<Record<string, unknown>>>(env, `${url.pathname}${url.search}`);
    results.push(...(response.results ?? []));
    if (!response.next) return results;
    const next = new URL(response.next, url);
    if (next.origin !== PLUGGY_BASE_URL || next.pathname !== '/v2/transactions') throw new PluggyError('PAGINATION_CURSOR_INVALID');
    url = next;
  }
  throw new PluggyError('PAGINATION_LIMIT_REACHED');
}

async function mapLimit<T, R>(values: T[], limit: number, fn: (value: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(values.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, values.length) }, async () => {
    while (next < values.length) {
      const index = next++;
      results[index] = await fn(values[index]);
    }
  }));
  return results;
}

export async function listItems(env: ProxyBindings, itemIds: string[]): Promise<{ items: SafeItem[]; errors: SyncError[] }> {
  const errors: SyncError[] = [];
  const results = await mapLimit(itemIds, 3, async (itemId) => {
    try { return await getItem(env, itemId); }
    catch (error) { errors.push(toSyncError(itemId, 'item', error)); return undefined; }
  });
  return { items: results.filter((item): item is SafeItem => item !== undefined), errors };
}

export async function syncPluggy(env: ProxyBindings, itemIds: string[], since: string): Promise<SyncPackage> {
  const packageData: SyncPackage = { fetchedAt: new Date().toISOString(), items: [], accounts: [], transactions: [], investments: [], loans: [], creditBills: [], errors: [] };
  const itemContexts = await mapLimit(itemIds, 3, async (itemId) => {
    try {
      const item = await getItem(env, itemId);
      packageData.items.push(item);
      const [accounts, investments, loans] = await Promise.all([
        getPagedResults<Record<string, unknown>>(env, '/accounts', new URLSearchParams({ itemId })),
        getPagedResults<Record<string, unknown>>(env, '/investments', new URLSearchParams({ itemId })).catch((error) => { packageData.errors.push(toSyncError(itemId, 'investments', error)); return []; }),
        pluggyJson<Page<Record<string, unknown>>>(env, '/loans', new URLSearchParams({ itemId })).then((response) => response.results ?? []).catch((error) => { packageData.errors.push(toSyncError(itemId, 'loans', error)); return []; }),
      ]);
      packageData.accounts.push(...accounts.map(safeAccount));
      packageData.investments.push(...investments.map((investment) => pickFields(investment, ['id', 'itemId', 'accountId', 'name', 'type', 'subtype', 'amount', 'balance', 'quantity', 'rate', 'rateType', 'profitability', 'dueDate', 'status'])));
      packageData.loans.push(...loans.map((loan) => pickFields(loan, ['id', 'itemId', 'accountId', 'type', 'balance', 'outstandingBalance', 'installmentAmount', 'dueDate', 'installments', 'status'])));
      return { itemId, accounts };
    } catch (error) {
      packageData.errors.push(toSyncError(itemId, 'accounts', error));
      return { itemId, accounts: [] };
    }
  });

  const accountTasks = itemContexts.flatMap(({ itemId, accounts }) => accounts.map((account) => ({ itemId, account })));
  await mapLimit(accountTasks, 3, async ({ itemId, account }) => {
    const accountId = stringOrUndefined(account.id);
    if (!accountId) { packageData.errors.push({ itemId, resource: 'transactions', code: 'ACCOUNT_ID_MISSING' }); return; }
    const tasks: Array<Promise<void>> = [getTransactions(env, accountId, since).then((rows) => { packageData.transactions.push(...rows.map(safeTransaction)); }).catch((error) => { packageData.errors.push(toSyncError(itemId, `transactions:${accountId}`, error)); })];
    if (account.subtype === 'CREDIT_CARD') {
      tasks.push(getPagedResults<Record<string, unknown>>(env, '/bills', new URLSearchParams({ accountId })).then((rows) => { packageData.creditBills.push(...rows.map((bill) => pickFields(bill, ['id', 'accountId', 'dueDate', 'closingDate', 'totalAmount', 'minimumAmount', 'status']))); }).catch((error) => { packageData.errors.push(toSyncError(itemId, `bills:${accountId}`, error)); }));
    }
    await Promise.all(tasks);
  });
  return packageData;
}

function toSyncError(itemId: string, resource: string, error: unknown): SyncError {
  return { itemId, resource, code: error instanceof PluggyError ? error.code : 'PLUGGY_REQUEST_FAILED' };
}
function stringOrUndefined(value: unknown): string | undefined { return typeof value === 'string' ? value : undefined; }
function stringOrNull(value: unknown): string | null { return typeof value === 'string' ? value : null; }

function safeAccount(account: Record<string, unknown>): Record<string, unknown> {
  const bankData = account.bankData && typeof account.bankData === 'object' ? account.bankData as Record<string, unknown> : {};
  const number = stringOrUndefined(account.number) ?? stringOrUndefined(bankData.accountNumber);
  const digits = number?.replace(/\D/g, '') ?? '';
  return {
    id: account.id, itemId: account.itemId, name: account.name, type: account.type, subtype: account.subtype,
    balance: account.balance, currencyCode: account.currencyCode,
    ...(digits ? { number: `•••• ${digits.slice(-4)}` } : {}),
  };
}

function safeTransaction(transaction: Record<string, unknown>): Record<string, unknown> {
  const merchant = transaction.merchant && typeof transaction.merchant === 'object' ? transaction.merchant as Record<string, unknown> : undefined;
  return {
    id: transaction.id, accountId: transaction.accountId, date: transaction.date, amount: transaction.amount,
    type: transaction.type, status: transaction.status, description: transaction.description,
    descriptionRaw: transaction.descriptionRaw,
    ...(typeof transaction.merchant === 'string' ? { merchant: transaction.merchant } : merchant && typeof merchant.name === 'string' ? { merchant: { name: merchant.name } } : {}),
  };
}

function safeItemErrorMessage(code: unknown): string {
  if (code === 'USER_AUTHORIZATION_EXPIRED') return 'A autorização expirou. Renove o acesso no MeuPluggy.';
  return 'A conexão precisa de atenção.';
}

function pickFields(value: Record<string, unknown>, fields: string[]): Record<string, unknown> {
  return Object.fromEntries(fields.filter((field) => value[field] !== undefined).map((field) => [field, value[field]]));
}

export class PluggyError extends Error {
  constructor(public readonly code: string) { super(code); this.name = 'PluggyError'; }
}
