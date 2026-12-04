import { beforeEach, describe, expect, it } from 'vitest';
import { createDemoDataset } from '@financas/shared';
import { db } from '../db/schema';
import { useFinanceStore } from './finance-store';

beforeEach(async () => {
  await db.delete();
  await db.open();
  useFinanceStore.setState({ accounts: [], categories: [], transactions: [], dataSource: 'empty', loading: true, initialized: false, error: null });
});

describe('abertura do espaço local', () => {
  it('carrega uma base de 20 mil lançamentos em menos de um segundo', async () => {
    const data = createDemoDataset(20_000);
    await db.transaction('rw', db.accounts, db.categories, db.transactions, db.settings, async () => {
      await db.categories.bulkPut(data.categories);
      await db.accounts.bulkAdd(data.accounts);
      await db.transactions.bulkAdd(data.transactions);
      await db.settings.put({ key: 'demoMode', value: true });
    });

    const start = performance.now();
    await useFinanceStore.getState().hydrate();
    const elapsed = performance.now() - start;

    expect(useFinanceStore.getState().transactions).toHaveLength(20_000);
    expect(elapsed).toBeLessThan(1_000);
  }, 30_000);

  it('mantém a demonstração identificada e permite removê-la antes da importação real', async () => {
    await useFinanceStore.getState().addDemoData(3);
    expect(useFinanceStore.getState().dataSource).toBe('demo');
    await expect(useFinanceStore.getState().importTransactions('demo-checking', [])).rejects.toThrow('Encerre a demonstração');

    await useFinanceStore.getState().clearDemoData();
    expect(useFinanceStore.getState().dataSource).toBe('empty');
    expect(useFinanceStore.getState().transactions).toHaveLength(0);
    expect(useFinanceStore.getState().accounts).toHaveLength(0);
  });
});
