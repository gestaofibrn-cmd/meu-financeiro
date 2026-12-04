import Dexie, { type EntityTable } from 'dexie';
import type { Account, Category, Connection, Setting, SyncLog, Transaction } from '@financas/shared';

export class FinanceDatabase extends Dexie {
  accounts!: EntityTable<Account, 'id'>;
  categories!: EntityTable<Category, 'id'>;
  transactions!: EntityTable<Transaction, 'id'>;
  settings!: EntityTable<Setting, 'key'>;
  connections!: EntityTable<Connection, 'id'>;
  syncLogs!: EntityTable<SyncLog, 'id'>;

  constructor(name = 'financas-pessoais') {
    super(name);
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

export const db = new FinanceDatabase();
