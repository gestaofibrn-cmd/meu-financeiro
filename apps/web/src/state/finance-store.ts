import { create } from 'zustand';
import { createDemoDataset, type Account, type Category, type Connection, type SyncLog, type Transaction } from '@financas/shared';
import { archiveAccount, createAccount, updateAccount, type AccountInput } from '../db/accounts';
import { ensureDefaultCategories, createCategory, mergeCategories, updateCategory, type CategoryInput } from '../db/categories';
import { createTransaction, deleteTransaction, importTransactions, updateTransaction, bulkEditTransactions, type ImportedTransaction, type TransactionInput } from '../db/transactions';
import { db } from '../db/schema';
import { readProxySettings, saveProxySettings, syncWithProxy, type ProxySettings, type SyncResult } from '../sync/sync';

type DataSource = 'empty' | 'local' | 'demo';

interface FinanceState {
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  connections: Connection[];
  syncLogs: SyncLog[];
  proxySettings: ProxySettings;
  lastPluggySyncAt?: string;
  syncBusy: boolean;
  syncMessage: string;
  dataSource: DataSource;
  loading: boolean;
  initialized: boolean;
  error: string | null;
  hydrate: () => Promise<void>;
  refresh: () => Promise<void>;
  addDemoData: (count?: number) => Promise<void>;
  clearDemoData: () => Promise<void>;
  addAccount: (input: AccountInput) => Promise<void>;
  editAccount: (id: string, changes: Parameters<typeof updateAccount>[1]) => Promise<void>;
  setAccountArchived: (id: string, archived: boolean) => Promise<void>;
  addCategory: (input: CategoryInput) => Promise<void>;
  editCategory: (id: string, changes: Parameters<typeof updateCategory>[1]) => Promise<void>;
  mergeCategories: (sourceId: string, targetId: string) => Promise<void>;
  addTransaction: (input: TransactionInput) => Promise<void>;
  editTransaction: (id: string, changes: Partial<TransactionInput>) => Promise<void>;
  removeTransaction: (id: string) => Promise<void>;
  bulkEdit: (ids: string[], changes: Pick<Partial<TransactionInput>, 'categoryId' | 'ignored'>) => Promise<number>;
  importTransactions: (accountId: string, rows: ImportedTransaction[]) => Promise<{ added: number; skipped: number }>;
  configureProxy: (settings: ProxySettings) => Promise<void>;
  syncPluggy: () => Promise<SyncResult>;
  setSyncMessage: (message: string) => void;
  clearError: () => void;
}

export const useFinanceStore = create<FinanceState>((set, get) => ({
  accounts: [],
  categories: [],
  transactions: [],
  connections: [],
  syncLogs: [],
  proxySettings: { proxyUrl: '', appToken: '' },
  lastPluggySyncAt: undefined,
  syncBusy: false,
  syncMessage: '',
  dataSource: 'empty',
  loading: true,
  initialized: false,
  error: null,

  hydrate: async () => {
    if (get().initialized) return;
    set({ loading: true, error: null });
    try {
      await ensureDefaultCategories();
      await get().refresh();
      set({ initialized: true, loading: false });
    } catch (error) {
      set({
        loading: false,
        initialized: false,
        error: errorMessage(error),
      });
    }
  },

  refresh: async () => {
    const [accounts, categories, transactions, demoSetting, connections, syncLogs, proxySettings, lastSync] = await Promise.all([
      db.accounts.toArray(),
      db.categories.toArray(),
      db.transactions.orderBy('date').reverse().toArray(),
      db.settings.get('demoMode'),
      db.connections.toArray(),
      db.syncLogs.orderBy('startedAt').reverse().limit(10).toArray(),
      readProxySettings(),
      db.settings.get('lastPluggySyncAt'),
    ]);
    const dataSource: DataSource = demoSetting?.value === true
      ? 'demo'
      : accounts.length || transactions.length
        ? 'local'
        : 'empty';
    set({ accounts, categories, transactions, dataSource, connections, syncLogs, proxySettings, lastPluggySyncAt: typeof lastSync?.value === 'string' ? lastSync.value : undefined, error: null });
  },

  addDemoData: async (count = 240) => {
    const data = createDemoDataset(count);
    await db.transaction('rw', db.accounts, db.categories, db.transactions, db.settings, async () => {
      if ((await db.accounts.count()) > 0 || (await db.transactions.count()) > 0) {
        throw new Error('A demonstração só pode ser adicionada a um espaço vazio.');
      }
      const existingCategoryIds = new Set(await db.categories.toCollection().primaryKeys());
      const missingCategories = data.categories.filter((category) => !existingCategoryIds.has(category.id));
      if (missingCategories.length) await db.categories.bulkAdd(missingCategories);
      await db.accounts.bulkAdd(data.accounts);
      await db.transactions.bulkAdd(data.transactions);
      await db.settings.put({ key: 'demoMode', value: true });
    });
    await get().refresh();
  },

  clearDemoData: async () => {
    await db.transaction('rw', db.accounts, db.transactions, db.settings, async () => {
      await db.transactions.where('externalId').startsWith('demo:').delete();
      const account = await db.accounts.get('demo-checking');
      if (account && !(await db.transactions.where('accountId').equals(account.id).count())) {
        await db.accounts.delete(account.id);
      }
      await db.settings.delete('demoMode');
    });
    await get().refresh();
  },

  addAccount: async (input) => {
    await createAccount(input);
    await get().refresh();
  },
  editAccount: async (id, changes) => {
    await updateAccount(id, changes);
    await get().refresh();
  },
  setAccountArchived: async (id, archived) => {
    await archiveAccount(id, archived);
    await get().refresh();
  },
  addCategory: async (input) => {
    await createCategory(input);
    await get().refresh();
  },
  editCategory: async (id, changes) => {
    await updateCategory(id, changes);
    await get().refresh();
  },
  mergeCategories: async (sourceId, targetId) => {
    await mergeCategories(sourceId, targetId);
    await get().refresh();
  },
  addTransaction: async (input) => {
    await createTransaction(input);
    await get().refresh();
  },
  editTransaction: async (id, changes) => {
    await updateTransaction(id, changes);
    await get().refresh();
  },
  removeTransaction: async (id) => {
    await deleteTransaction(id);
    await get().refresh();
  },
  bulkEdit: async (ids, changes) => {
    const count = await bulkEditTransactions(ids, changes);
    await get().refresh();
    return count;
  },
  importTransactions: async (accountId, rows) => {
    if (get().dataSource === 'demo') {
      throw new Error('Encerre a demonstração antes de importar seus dados. Os registros fictícios serão removidos.');
    }
    const result = await importTransactions(accountId, rows);
    await get().refresh();
    return result;
  },
  configureProxy: async (settings) => {
    await saveProxySettings(settings);
    await get().refresh();
  },
  syncPluggy: async () => {
    set({ syncBusy: true, syncMessage: '' });
    try {
      const result = await syncWithProxy();
      await get().refresh();
      set({ syncMessage: result.errors.length ? `Sincronização concluída com ${result.errors.length} aviso(s).` : `Sincronização concluída: ${result.added} novo(s), ${result.updated} atualizado(s).` });
      return result;
    } catch (error) {
      const message = errorMessage(error);
      set({ syncMessage: message });
      throw error;
    } finally { set({ syncBusy: false }); }
  },
  setSyncMessage: (message) => set({ syncMessage: message }),
  clearError: () => set({ error: null }),
}));

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Não foi possível salvar as alterações.';
}
