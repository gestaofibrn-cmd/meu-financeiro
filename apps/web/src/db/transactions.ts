import type { Transaction, TransactionKind, TransactionStatus, TransactionSplit } from '@financas/shared';
import { z } from 'zod';
import { db, type FinanceDatabase } from './schema';
import { createFingerprint, createId } from './ids';

const splitSchema = z.object({
  categoryId: z.string().min(1),
  amountCents: z.number().int().safe().refine((amount) => amount !== 0),
  note: z.string().optional(),
});

const transactionInputSchema = z
  .object({
    accountId: z.string().min(1),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a data no formato AAAA-MM-DD.').refine(isValidDate, 'Informe uma data que existe.'),
    amountCents: z.number().int().safe().refine((amount) => amount !== 0, 'O valor precisa ser diferente de zero.'),
    description: z.string().trim().min(1, 'Informe uma descrição.').max(160),
    kind: z.enum(['income', 'expense', 'transfer']),
    categoryId: z.string().optional(),
    status: z.enum(['posted', 'pending']).default('posted'),
    tags: z.array(z.string().trim().min(1)).default([]),
    notes: z.string().max(2000).optional(),
    ignored: z.boolean().default(false),
    splits: z.array(splitSchema).optional(),
  })
  .superRefine((value, context) => {
    if (value.kind === 'expense' && value.amountCents >= 0) {
      context.addIssue({ code: 'custom', path: ['amountCents'], message: 'Despesa precisa ter valor negativo.' });
    }
    if (value.kind === 'income' && value.amountCents <= 0) {
      context.addIssue({ code: 'custom', path: ['amountCents'], message: 'Receita precisa ter valor positivo.' });
    }
    if (value.splits?.length) {
      const splitTotal = value.splits.reduce((sum, split) => sum + split.amountCents, 0);
      if (splitTotal !== value.amountCents) {
        context.addIssue({ code: 'custom', path: ['splits'], message: 'As partes precisam somar o valor da transação.' });
      }
    }
  });

export type TransactionInput = z.input<typeof transactionInputSchema>;

export interface ImportedTransaction {
  date: string;
  amountCents: number;
  description: string;
  kind: TransactionKind;
  categoryId?: string;
  status?: TransactionStatus;
  externalId?: string;
  descriptionRaw?: string;
}

export async function createTransaction(
  input: TransactionInput,
  database: FinanceDatabase = db,
): Promise<Transaction> {
  const values = transactionInputSchema.parse(input);
  const now = new Date().toISOString();
  const transaction: Transaction = {
    ...values,
    id: createId('transaction'),
    externalId: 'manual',
    fingerprint: fingerprintFor(values.accountId, values.date, values.amountCents, values.description),
    userEdited: {},
    createdAt: now,
    updatedAt: now,
  };

  await database.transaction('rw', database.accounts, database.transactions, async () => {
    const account = await database.accounts.get(values.accountId);
    if (!account) throw new Error('Escolha uma conta existente.');
    await database.transactions.add(transaction);
    const balanceChange = transaction.status === 'posted' && !isProviderManaged(account) ? transaction.amountCents : 0;
    if (balanceChange) {
      await database.accounts.update(account.id, {
        balanceCents: account.balanceCents + balanceChange,
        updatedAt: now,
      });
    }
  });
  return transaction;
}

export async function updateTransaction(
  id: string,
  changes: Partial<TransactionInput>,
  database: FinanceDatabase = db,
): Promise<Transaction> {
  let result: Transaction | undefined;
  await database.transaction('rw', database.accounts, database.transactions, async () => {
    const current = await database.transactions.get(id);
    if (!current) throw new Error('Transação não encontrada.');
    const values = transactionInputSchema.parse({ ...current, ...changes });
    const updatedAt = new Date().toISOString();
    const updated: Transaction = {
      ...current,
      ...values,
      userEdited: { ...current.userEdited, ...editedFields(changes) },
      fingerprint: fingerprintFor(values.accountId, values.date, values.amountCents, values.description),
      updatedAt,
    };

    const previousBalanceChange = current.status === 'posted' ? current.amountCents : 0;
    const nextBalanceChange = updated.status === 'posted' ? updated.amountCents : 0;
    const affectedAccountIds = new Set([current.accountId, updated.accountId]);
    for (const accountId of affectedAccountIds) {
      const account = await database.accounts.get(accountId);
      if (!account) throw new Error('Conta da transação não encontrada.');
      const balanceDelta = isProviderManaged(account) ? 0 :
        (accountId === updated.accountId ? nextBalanceChange : 0) -
        (accountId === current.accountId ? previousBalanceChange : 0);
      if (balanceDelta) {
        await database.accounts.update(accountId, {
          balanceCents: account.balanceCents + balanceDelta,
          updatedAt,
        });
      }
    }

    await database.transactions.put(updated);
    result = updated;
  });
  return result!;
}

export async function deleteTransaction(id: string, database: FinanceDatabase = db): Promise<void> {
  await database.transaction('rw', database.accounts, database.transactions, async () => {
    const transaction = await database.transactions.get(id);
    if (!transaction) return;
    if (transaction.externalId !== 'manual' && !transaction.externalId.startsWith('demo:')) {
      throw new Error('Transações sincronizadas não podem ser excluídas nesta fase.');
    }
    if (transaction.status === 'posted') {
      const account = await database.accounts.get(transaction.accountId);
      if (account && !isProviderManaged(account)) {
        await database.accounts.update(account.id, {
          balanceCents: account.balanceCents - transaction.amountCents,
          updatedAt: new Date().toISOString(),
        });
      }
    }
    await database.transactions.delete(id);
  });
}

export async function bulkEditTransactions(
  ids: string[],
  changes: Pick<Partial<TransactionInput>, 'categoryId' | 'ignored'>,
  database: FinanceDatabase = db,
): Promise<number> {
  if (ids.length === 0) return 0;
  const values = z.object({ categoryId: z.string().optional(), ignored: z.boolean().optional() }).parse(changes);
  const transactions = await database.transactions.bulkGet(ids);
  const updated = transactions.filter((transaction): transaction is Transaction => Boolean(transaction)).map((transaction) => ({
    ...transaction,
    ...values,
    userEdited: {
      ...transaction.userEdited,
      ...(values.categoryId !== undefined ? { categoryId: true as const } : {}),
      ...(values.ignored !== undefined ? { ignored: true as const } : {}),
    },
    updatedAt: new Date().toISOString(),
  }));
  if (updated.length) await database.transactions.bulkPut(updated);
  return updated.length;
}

export async function importTransactions(
  accountId: string,
  imported: ImportedTransaction[],
  database: FinanceDatabase = db,
): Promise<{ added: number; skipped: number }> {
  return database.transaction('rw', database.accounts, database.transactions, async () => {
    const account = await database.accounts.get(accountId);
    if (!account) throw new Error('Escolha uma conta existente.');
    const existing = new Set(await database.transactions.orderBy('fingerprint').keys());
    const now = new Date().toISOString();
    const additions: Transaction[] = [];
    let balanceDelta = 0;
    let skipped = 0;

    for (const row of imported) {
      const values = transactionInputSchema.parse({ ...row, accountId });
      const fingerprint = fingerprintFor(accountId, values.date, values.amountCents, values.description);
      if (existing.has(fingerprint)) {
        skipped += 1;
        continue;
      }
      existing.add(fingerprint);
      const id = createId('transaction');
      additions.push({
        ...values,
        id,
        externalId: row.externalId ?? 'manual',
        descriptionRaw: row.descriptionRaw,
        fingerprint,
        userEdited: {},
        createdAt: now,
        updatedAt: now,
      });
      if (values.status === 'posted' && !isProviderManaged(account)) balanceDelta += values.amountCents;
    }

    if (additions.length) {
      await database.transactions.bulkAdd(additions);
      if (balanceDelta) {
        await database.accounts.update(account.id, {
          balanceCents: account.balanceCents + balanceDelta,
          updatedAt: now,
        });
      }
    }
    return { added: additions.length, skipped };
  });
}

export async function listTransactions(database: FinanceDatabase = db): Promise<Transaction[]> {
  return database.transactions.orderBy('date').reverse().toArray();
}

export function fingerprintFor(accountId: string, date: string, amountCents: number, description: string): string {
  return createFingerprint([accountId, date, amountCents, description]);
}

function editedFields(changes: Partial<TransactionInput>): Transaction['userEdited'] {
  const fields: Transaction['userEdited'] = {};
  for (const key of ['categoryId', 'description', 'notes', 'tags', 'ignored', 'splits', 'date'] as const) {
    if (key in changes) fields[key] = true;
  }
  return fields;
}

function isValidDate(value: string): boolean {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() + 1 === month && date.getUTCDate() === day;
}

function isProviderManaged(account: { externalId: string }): boolean { return account.externalId.startsWith('pluggy:'); }

export function validateSplit(amountCents: number, splits: TransactionSplit[]): void {
  const parsed = z.array(splitSchema).min(2).parse(splits);
  if (parsed.reduce((sum, split) => sum + split.amountCents, 0) !== amountCents) {
    throw new Error('As partes precisam somar exatamente o valor original.');
  }
}
