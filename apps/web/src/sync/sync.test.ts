import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FinanceDatabase } from '../db/schema';
import { applySyncPayload, saveProxySettings, syncWithProxy } from './sync';

let database: FinanceDatabase;
const payload = (itemId = 'item-a', transactionId = 'tx-1', status = 'PENDING') => ({
  fetchedAt: '2026-12-03T12:00:00.000Z',
  items: [{ id: itemId, status: 'UPDATED', connector: { name: 'Banco Exemplo' } }],
  accounts: [{ id: `account-${itemId}`, itemId, name: 'Conta principal', type: 'BANK', subtype: 'CHECKING_ACCOUNT', balance: 125.5, number: '12345678' }],
  transactions: [{ id: transactionId, accountId: `account-${itemId}`, date: '2026-12-02T00:00:00.000Z', amount: 12.34, type: 'DEBIT', status, description: 'Mercado', descriptionRaw: 'Compra no mercado', merchant: { name: 'Mercado' } }],
  errors: [],
});

beforeEach(async () => { database = new FinanceDatabase(`sync-test-${crypto.randomUUID()}`); await database.open(); });
afterEach(async () => { await database.delete(); });

describe('sincronização local da Pluggy', () => {
  it('importa uma vez, atualiza pendente para confirmado e preserva as edições feitas no app', async () => {
    const first = await applySyncPayload(payload(), database);
    expect(first.added).toBe(1);
    const transaction = await database.transactions.toCollection().first();
    expect(transaction?.amountCents).toBe(-1234);
    expect(transaction?.status).toBe('pending');
    await database.transactions.update(transaction!.id, { categoryId: 'cat-market-1', description: 'Mercado editado', notes: 'Conferido', tags: ['casa'], ignored: true, userEdited: { categoryId: true, description: true, notes: true, tags: true, ignored: true } });

    const second = await applySyncPayload(payload('item-a', 'tx-1', 'POSTED'), database);
    expect(second).toMatchObject({ added: 0, updated: 1 });
    expect(await database.transactions.count()).toBe(1);
    expect(await database.transactions.toCollection().first()).toMatchObject({ status: 'posted', categoryId: 'cat-market-1', description: 'Mercado editado', notes: 'Conferido', tags: ['casa'], ignored: true });
    expect(await database.accounts.toCollection().first()).toMatchObject({ balanceCents: 12550 });
  });

  it('reconhece conta e transação após reconectar com novos IDs do provedor', async () => {
    await applySyncPayload(payload('item-a', 'tx-original'), database);
    const oldAccount = await database.accounts.toCollection().first();
    const oldTransaction = await database.transactions.toCollection().first();
    const result = await applySyncPayload(payload('item-b', 'tx-renovado'), database);
    expect(result.added).toBe(0);
    expect(result.updated).toBe(1);
    expect(await database.accounts.count()).toBe(1);
    expect((await database.accounts.toCollection().first())?.id).toBe(oldAccount?.id);
    expect(await database.transactions.count()).toBe(1);
    expect((await database.transactions.toCollection().first())?.id).toBe(oldTransaction?.id);
  });

  it('valida endereço seguro e impede sincronização dentro da demonstração', async () => {
    await expect(saveProxySettings({ proxyUrl: 'http://example.com', appToken: 'a'.repeat(32) }, database)).rejects.toThrow('HTTPS');
    await saveProxySettings({ proxyUrl: 'http://localhost:8787', appToken: 'a'.repeat(32) }, database);
    await database.settings.put({ key: 'demoMode', value: true });
    await expect(syncWithProxy(database, vi.fn())).rejects.toThrow('Encerre a demonstração');
  });
});
