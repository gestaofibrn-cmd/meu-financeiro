import type { SupabaseClient } from '@supabase/supabase-js';
import { db, type FinanceDatabase } from '../db/schema';

export interface FinanceSnapshot {
  accounts: unknown[];
  categories: unknown[];
  transactions: unknown[];
  settings: unknown[];
  connections: unknown[];
  syncLogs: unknown[];
}

const tableNames = ['accounts', 'categories', 'transactions', 'settings', 'connections', 'syncLogs'] as const;
type SnapshotTable = typeof tableNames[number];
const emptySnapshot = (): FinanceSnapshot => ({ accounts: [], categories: [], transactions: [], settings: [], connections: [], syncLogs: [] });

export async function loadCloudSnapshot(client: SupabaseClient, userId: string): Promise<{ exists: boolean; revision: number; legacyImported: boolean }> {
  const { data, error } = await client.from('finance_snapshots').select('payload,revision').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  if (!data) return { exists: false, revision: 0, legacyImported: false };
  await replaceMemorySnapshot(data.payload as Partial<FinanceSnapshot>);
  const payload = data.payload as Partial<FinanceSnapshot>;
  const legacyImported = Boolean(payload.settings?.some((setting) => (setting as { key?: string }).key === 'legacyImportCompletedAt'));
  return { exists: true, revision: Number(data.revision) || 1, legacyImported };
}

export async function saveCloudSnapshot(client: SupabaseClient, userId: string, database: FinanceDatabase): Promise<number> {
  const snapshot: FinanceSnapshot = {
    accounts: await database.accounts.toArray(),
    categories: await database.categories.toArray(),
    transactions: await database.transactions.toArray(),
    settings: (await database.settings.toArray()).filter((setting) => setting.key !== 'appToken'),
    connections: await database.connections.toArray(),
    syncLogs: await database.syncLogs.toArray(),
  };
  const { data: current, error: readError } = await client.from('finance_snapshots').select('revision').eq('user_id', userId).maybeSingle();
  if (readError) throw readError;
  const revision = (Number(current?.revision) || 0) + 1;
  const { error } = await client.from('finance_snapshots').upsert({ user_id: userId, payload: snapshot, revision, updated_at: new Date().toISOString() });
  if (error) throw error;
  return revision;
}

export async function replaceMemorySnapshot(payload: Partial<FinanceSnapshot>, database?: FinanceDatabase): Promise<void> {
  const target = database ?? db;
  await target.transaction('rw', [target.accounts, target.categories, target.transactions, target.settings, target.connections, target.syncLogs], async () => {
    for (const name of tableNames) await target.table(name).clear();
    const data = { ...emptySnapshot(), ...payload };
    for (const name of tableNames) {
      const rows = data[name as SnapshotTable] as never[];
      if (rows.length) await target.table(name).bulkPut(rows);
    }
  });
}

export async function mergeMemorySnapshot(additional: Partial<FinanceSnapshot>, database: FinanceDatabase = db): Promise<void> {
  const current: FinanceSnapshot = {
    accounts: await database.accounts.toArray(), categories: await database.categories.toArray(),
    transactions: await database.transactions.toArray(), settings: await database.settings.toArray(),
    connections: await database.connections.toArray(), syncLogs: await database.syncLogs.toArray(),
  };
  const merged: FinanceSnapshot = { ...current };
  for (const name of tableNames) {
    const rows = new Map<string, unknown>();
    for (const row of additional[name] ?? []) rows.set(rowKey(name, row), row);
    for (const row of current[name]) rows.set(rowKey(name, row), row);
    merged[name] = [...rows.values()];
  }
  await replaceMemorySnapshot(merged, database);
}

export async function readLegacyDeviceSnapshot(): Promise<FinanceSnapshot> {
  const nativeIndexedDB = window.indexedDB;
  if (!nativeIndexedDB) throw new Error('Este navegador não permite ler a cópia antiga.');
  if (nativeIndexedDB.databases) {
    const databases = await nativeIndexedDB.databases();
    if (!databases.some((database) => database.name === 'financas-pessoais')) return emptySnapshot();
  }
  const legacy = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = nativeIndexedDB.open('financas-pessoais');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Não foi possível abrir a cópia antiga.'));
  });
  try {
    const snapshot = emptySnapshot();
    for (const name of tableNames) {
      if (!legacy.objectStoreNames.contains(name)) continue;
      snapshot[name] = await new Promise<unknown[]>((resolve, reject) => {
        const request = legacy.transaction(name, 'readonly').objectStore(name).getAll();
        request.onsuccess = () => resolve(request.result as unknown[]);
        request.onerror = () => reject(request.error ?? new Error('Não foi possível ler a cópia antiga.'));
      });
    }
    return snapshot;
  } finally {
    legacy.close();
  }
}

export function subscribeToCloudSnapshot(client: SupabaseClient, userId: string, onChange: (revision: number) => void) {
  return client.channel(`finance-snapshot-${userId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'finance_snapshots', filter: `user_id=eq.${userId}` }, (event) => {
      const revision = Number((event.new as { revision?: number } | undefined)?.revision) || 0;
      onChange(revision);
    })
    .subscribe();
}

function rowKey(table: SnapshotTable, value: unknown): string {
  const row = value as Record<string, unknown>;
  if (table === 'settings') return String(row.key);
  if (table === 'transactions' && typeof row.externalId === 'string' && row.externalId.startsWith('pluggy:')) return row.externalId;
  return String(row.id ?? '');
}
