import type { Account, Connection, SyncLog, Transaction } from '@financas/shared';
import { createId, createFingerprint } from '../db/ids';
import { db, type FinanceDatabase } from '../db/schema';

type RemoteItem = { id: string; status?: string; executionStatus?: string; connector?: { name?: string; imageUrl?: string }; lastUpdatedAt?: string | null; consentExpiresAt?: string | null; error?: { code?: string; message?: string } | null };
type RemoteAccount = Record<string, unknown> & { id?: string; itemId?: string; name?: string; type?: string; subtype?: string; balance?: number; currencyCode?: string; number?: string; bankData?: Record<string, unknown>; creditData?: Record<string, unknown> };
type RemoteTransaction = Record<string, unknown> & { id?: string; accountId?: string; date?: string; amount?: number; type?: string; status?: string; description?: string; descriptionRaw?: string; merchant?: { name?: string } | string };
type SyncResponse = { fetchedAt: string; items: RemoteItem[]; accounts: RemoteAccount[]; transactions: RemoteTransaction[]; errors: SyncLog['errors'] };

export interface ProxySettings { proxyUrl: string; appToken: string; }
export interface SyncResult { added: number; updated: number; errors: SyncLog['errors']; }

export async function saveProxySettings(settings: ProxySettings, database: FinanceDatabase = db): Promise<void> {
  const proxyUrl = normalizeProxyUrl(settings.proxyUrl);
  const appToken = settings.appToken.trim();
  if (appToken.length < 24 || appToken.length > 256) throw new Error('O token de acesso precisa ter entre 24 e 256 caracteres.');
  await database.settings.bulkPut([{ key: 'proxyUrl', value: proxyUrl }, { key: 'appToken', value: appToken }]);
}

export async function readProxySettings(database: FinanceDatabase = db): Promise<ProxySettings> {
  const [url, token] = await Promise.all([database.settings.get('proxyUrl'), database.settings.get('appToken')]);
  return { proxyUrl: typeof url?.value === 'string' ? url.value : '', appToken: typeof token?.value === 'string' ? token.value : '' };
}

export async function syncWithProxy(database: FinanceDatabase = db, fetcher: typeof fetch = fetch): Promise<SyncResult> {
  if ((await database.settings.get('demoMode'))?.value === true) throw new Error('Encerre a demonstração antes de conectar dados reais.');
  const settings = await readProxySettings(database);
  if (!settings.proxyUrl || !settings.appToken) throw new Error('Configure o endereço do proxy e o token de acesso.');
  const startedAt = new Date().toISOString();
  const lastSync = await database.settings.get('lastPluggySyncAt');
  const since = typeof lastSync?.value === 'string' ? overlapDate(lastSync.value, 7) : overlapDate(startedAt, 200);
  const response = await fetcher(`${settings.proxyUrl}/v1/sync?since=${since}`, { headers: { Authorization: `Bearer ${settings.appToken}` }, cache: 'no-store' });
  if (!response.ok) throw new Error(response.status === 401 ? 'Token do proxy inválido.' : response.status === 429 ? 'Muitas tentativas. Aguarde um minuto e tente novamente.' : `Proxy indisponível (HTTP ${response.status}).`);
  const payload = await response.json() as SyncResponse;
  const result = await applySyncPayload(payload, database);
  const finishedAt = new Date().toISOString();
  const log: SyncLog = { id: createId('sync'), startedAt, finishedAt, added: result.added, updated: result.updated, errors: result.errors };
  await database.transaction('rw', database.settings, database.syncLogs, async () => {
    await database.settings.put({ key: 'lastPluggySyncAt', value: finishedAt });
    await database.syncLogs.add(log);
  });
  return result;
}

export async function applySyncPayload(payload: SyncResponse, database: FinanceDatabase = db): Promise<SyncResult> {
  const now = new Date().toISOString();
  let added = 0; let updated = 0;
  const errors = [...(payload.errors ?? [])];
  await database.transaction('rw', database.accounts, database.transactions, database.connections, async () => {
    const oldConnections = new Map((await database.connections.toArray()).map((connection) => [connection.id, connection]));
    const connections: Connection[] = payload.items.map((item) => ({
      id: item.id, institutionName: item.connector?.name || 'Instituição financeira', logoUrl: item.connector?.imageUrl,
      status: item.status || 'UNKNOWN', executionStatus: item.executionStatus, lastUpdatedAt: item.lastUpdatedAt,
      consentExpiresAt: item.consentExpiresAt, error: item.error, updatedAt: payload.fetchedAt || now,
    }));
    if (connections.length) await database.connections.bulkPut(connections);

    const accountIds = new Map<string, string>();
    for (const remote of payload.accounts) {
      if (!remote.id) continue;
      if (typeof remote.currencyCode === 'string' && remote.currencyCode !== 'BRL') {
        errors.push({ itemId: typeof remote.itemId === 'string' ? remote.itemId : 'unknown', resource: 'accounts', code: 'UNSUPPORTED_CURRENCY' });
        continue;
      }
      const fingerprint = accountProviderFingerprint(remote);
      let account = await database.accounts.where('externalId').equals(`pluggy:${remote.id}`).first();
      if (!account && fingerprint) account = await database.accounts.where('providerFingerprint').equals(fingerprint).first();
      const id = account?.id ?? createId('account');
      const reportedBalanceCents = Math.round((Number(remote.balance) || 0) * 100);
      const isCreditCard = remote.type === 'CREDIT' || remote.subtype === 'CREDIT_CARD';
      const next: Account = {
        id, externalId: `pluggy:${remote.id}`, connectionId: typeof remote.itemId === 'string' ? remote.itemId : undefined,
        providerFingerprint: fingerprint, kind: accountKind(remote), name: remote.name || account?.name || 'Conta conectada',
        numberMasked: accountNumberLastFour(remote), balanceCents: isCreditCard ? -reportedBalanceCents : reportedBalanceCents,
        currency: 'BRL', includeInNetWorth: account?.includeInNetWorth ?? true, archived: false,
        color: account?.color, icon: account?.icon, createdAt: account?.createdAt ?? now, updatedAt: now,
      };
      await database.accounts.put(next);
      accountIds.set(remote.id, id);
    }

    const allAccounts = await database.accounts.toArray();
    for (const remote of payload.transactions) {
      if (!remote.id || !remote.accountId || !remote.date) continue;
      const accountId = accountIds.get(remote.accountId) ?? allAccounts.find((account) => account.externalId === `pluggy:${remote.accountId}`)?.id;
      if (!accountId) continue;
      const amountCents = Math.round(Math.abs(Number(remote.amount) || 0) * 100) * (String(remote.type).toUpperCase() === 'CREDIT' ? 1 : -1);
      if (amountCents === 0) continue;
      const date = safeDate(remote.date);
      if (!date) continue;
      const descriptionRaw = typeof remote.descriptionRaw === 'string' ? remote.descriptionRaw : typeof remote.description === 'string' ? remote.description : 'Lançamento bancário';
      const fingerprint = createFingerprint([accountId, date, amountCents, descriptionRaw]);
      const externalId = `pluggy:${remote.id}`;
      const current = await database.transactions.where('externalId').equals(externalId).first()
        ?? await database.transactions.where('fingerprint').equals(fingerprint).first();
      const status = String(remote.status).toUpperCase() === 'PENDING' ? 'pending' : 'posted';
      const updatedTransaction: Transaction = {
        id: current?.id ?? createId('transaction'), externalId, accountId, date: current?.userEdited.date ? current.date : date, amountCents,
        description: current?.userEdited.description ? current.description : (typeof remote.description === 'string' ? remote.description : descriptionRaw).slice(0, 160),
        descriptionRaw, merchant: typeof remote.merchant === 'string' ? remote.merchant : remote.merchant?.name,
        categoryId: current?.categoryId, status, kind: amountCents > 0 ? 'income' : 'expense', tags: current?.tags ?? [], notes: current?.notes,
        ignored: current?.ignored ?? false, fingerprint, userEdited: current?.userEdited ?? {}, createdAt: current?.createdAt ?? now, updatedAt: now,
        ...(current?.splits ? { splits: current.splits } : {}), ...(current?.attachmentIds ? { attachmentIds: current.attachmentIds } : {}),
      };
      await database.transactions.put(updatedTransaction);
      if (current) updated += 1; else added += 1;
    }
    // Keep prior connection details if this response omits an item because of a transient error.
    for (const [id, old] of oldConnections) if (!connections.some((connection) => connection.id === id)) await database.connections.put(old);
  });
  return { added, updated, errors };
}

export function normalizeProxyUrl(value: string): string {
  let url: URL;
  try { url = new URL(value.trim()); } catch { throw new Error('Informe um endereço válido para o proxy.'); }
  const local = ['localhost', '127.0.0.1'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) throw new Error('O proxy precisa usar HTTPS. Em desenvolvimento, HTTP local é permitido.');
  return url.toString().replace(/\/$/, '');
}

function overlapDate(value: string, days: number): string { const date = new Date(value); date.setUTCDate(date.getUTCDate() - days); return date.toISOString().slice(0, 10); }
function safeDate(value: string): string | undefined { const date = new Date(value); return Number.isNaN(date.getTime()) ? undefined : date.toISOString().slice(0, 10); }
function accountKind(account: RemoteAccount): Account['kind'] {
  if (account.type === 'CREDIT' || account.subtype === 'CREDIT_CARD') return 'credit_card';
  if (account.subtype === 'SAVINGS_ACCOUNT') return 'savings';
  if (account.type === 'INVESTMENT') return 'investment';
  if (account.type === 'BANK') return 'checking';
  return 'other';
}
function accountProviderFingerprint(account: RemoteAccount): string | undefined {
  const rawNumber = account.number ?? account.bankData?.accountNumber ?? account.creditData?.level;
  const digits = typeof rawNumber === 'string' || typeof rawNumber === 'number' ? String(rawNumber).replace(/\D/g, '') : '';
  if (!account.name && !digits) return undefined;
  return createFingerprint([account.type, account.subtype, account.name, digits ? digits.slice(-4) : '']);
}
function accountNumberLastFour(account: RemoteAccount): string | undefined {
  const rawNumber = account.number ?? account.bankData?.accountNumber;
  const digits = typeof rawNumber === 'string' || typeof rawNumber === 'number' ? String(rawNumber).replace(/\D/g, '') : '';
  return digits ? `•••• ${digits.slice(-4)}` : undefined;
}
