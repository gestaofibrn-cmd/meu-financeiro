import Dexie, { type DexieOptions, type EntityTable } from 'dexie';
import type { Account, Category, Connection, Setting, SyncLog, Transaction } from '@financas/shared';

export class FinanceDatabase extends Dexie {
  accounts!: EntityTable<Account, 'id'>;
  categories!: EntityTable<Category, 'id'>;
  transactions!: EntityTable<Transaction, 'id'>;
  settings!: EntityTable<Setting, 'key'>;
  connections!: EntityTable<Connection, 'id'>;
  syncLogs!: EntityTable<SyncLog, 'id'>;

  constructor(name = 'financas-pessoais', options?: DexieOptions) {
    super(name, options);
    this.version(1).stores({
      accounts: 'id, externalId, kind, archived, includeInNetWorth',
      categories: 'id, parentId, name, kind, archived',
      transactions:
        'id, externalId, accountId, date, [accountId+date], categoryId, [categoryId+date], status, fingerprint, transferPairId',
      settings: '&key',
    });
    this.version(2).stores({
      accounts: 'id, externalId, connectionId, providerFingerprint, kind, archived, includeInNetWorth',
      categories: 'id, parentId, name, kind, archived',
      transactions:
        'id, externalId, accountId, date, [accountId+date], categoryId, [categoryId+date], status, fingerprint, transferPairId',
      settings: '&key',
      connections: 'id, status, consentExpiresAt',
      syncLogs: 'id, startedAt, finishedAt',
    });
  }
}

// Os registros financeiros vivem somente nesta memória durante a sessão.
// A cópia persistente é o snapshot protegido no Supabase.
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
const volatileIndexedDB = new IDBFactory();
export const db = new FinanceDatabase('financas-pessoais-em-memoria', {
  indexedDB: volatileIndexedDB,
  IDBKeyRange,
});

export async function clearVolatileFinanceData(): Promise<void> {
  await db.transaction('rw', [db.accounts, db.categories, db.transactions, db.settings, db.connections, db.syncLogs], async () => {
    await Promise.all([db.accounts.clear(), db.categories.clear(), db.transactions.clear(), db.settings.clear(), db.connections.clear(), db.syncLogs.clear()]);
  });
}
