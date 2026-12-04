import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAccount, archiveAccount } from './accounts';
import { ensureDefaultCategories, mergeCategories, updateCategory } from './categories';
import { FinanceDatabase } from './schema';
import { createTransaction, importTransactions, updateTransaction } from './transactions';

let database: FinanceDatabase;

beforeEach(async () => {
  database = new FinanceDatabase(`financas-test-${crypto.randomUUID()}`);
  await database.open();
  await ensureDefaultCategories(database);
});

afterEach(async () => {
  await database.delete();
});

describe('repositórios locais', () => {
  it('mantém o saldo da conta consistente ao criar e editar lançamentos', async () => {
    const account = await createAccount(
      { kind: 'checking', name: 'Principal', balanceCents: 100_000, includeInNetWorth: true },
      database,
    );
    const transaction = await createTransaction(
      {
        accountId: account.id,
        date: '2026-12-03',
        amountCents: -1_000,
        description: 'Mercado',
        kind: 'expense',
        categoryId: 'cat-market-1',
      },
      database,
    );
    expect((await database.accounts.get(account.id))?.balanceCents).toBe(99_000);

    await updateTransaction(transaction.id, { amountCents: -1_200 }, database);
    expect((await database.accounts.get(account.id))?.balanceCents).toBe(98_800);

    await updateTransaction(transaction.id, { status: 'pending' }, database);
    expect((await database.accounts.get(account.id))?.balanceCents).toBe(100_000);
  });

  it('recusa splits que não somam o valor original', async () => {
    const account = await createAccount(
      { kind: 'checking', name: 'Principal', balanceCents: 0, includeInNetWorth: true },
      database,
    );
    await expect(
      createTransaction(
        {
          accountId: account.id,
          date: '2026-12-03',
          amountCents: -10_000,
          description: 'Compra dividida',
          kind: 'expense',
          splits: [
            { categoryId: 'cat-home-1', amountCents: -4_000 },
            { categoryId: 'cat-market-1', amountCents: -5_000 },
          ],
        },
        database,
      ),
    ).rejects.toThrow('As partes precisam somar o valor da transação.');
  });

  it('mescla categorias e atualiza lançamentos já armazenados', async () => {
    const account = await createAccount(
      { kind: 'checking', name: 'Principal', balanceCents: 0, includeInNetWorth: true },
      database,
    );
    const transaction = await createTransaction(
      {
        accountId: account.id,
        date: '2026-12-03',
        amountCents: -1_000,
        description: 'Feira',
        kind: 'expense',
        categoryId: 'cat-market-1',
      },
      database,
    );

    await mergeCategories('cat-market-1', 'cat-home-1', database);
    expect((await database.categories.get('cat-market-1'))).toBeUndefined();
    expect((await database.transactions.get(transaction.id))?.categoryId).toBe('cat-home-1');
  });

  it('importa uma transação apenas uma vez ao repetir o mesmo arquivo', async () => {
    const account = await createAccount(
      { kind: 'checking', name: 'Principal', balanceCents: 0, includeInNetWorth: true },
      database,
    );
    const rows = [
      {
        date: '2026-12-03',
        amountCents: -2_500,
        description: 'Padaria',
        kind: 'expense' as const,
        categoryId: 'cat-market-3',
      },
    ];

    expect(await importTransactions(account.id, rows, database)).toEqual({ added: 1, skipped: 0 });
    expect(await importTransactions(account.id, rows, database)).toEqual({ added: 0, skipped: 1 });
    expect(await database.transactions.count()).toBe(1);
    expect((await database.accounts.get(account.id))?.balanceCents).toBe(-2_500);
  });

  it('arquiva uma conta sem apagar seu histórico', async () => {
    const account = await createAccount(
      { kind: 'cash', name: 'Carteira', balanceCents: 0, includeInNetWorth: true },
      database,
    );
    await archiveAccount(account.id, true, database);
    expect((await database.accounts.get(account.id))?.archived).toBe(true);
  });

  it('arquiva e restaura categoria principal junto com as subcategorias', async () => {
    await updateCategory('cat-home', { archived: true }, database);
    expect((await database.categories.get('cat-home'))?.archived).toBe(true);
    expect((await database.categories.get('cat-home-1'))?.archived).toBe(true);
    await updateCategory('cat-home', { archived: false }, database);
    expect((await database.categories.get('cat-home-1'))?.archived).toBe(false);
  });
});
