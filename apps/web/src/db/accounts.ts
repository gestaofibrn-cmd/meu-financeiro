import type { Account, AccountKind } from '@financas/shared';
import { z } from 'zod';
import { db, type FinanceDatabase } from './schema';
import { createId } from './ids';

const accountInputSchema = z.object({
  kind: z.enum(['checking', 'savings', 'credit_card', 'cash', 'investment', 'other']),
  name: z.string().trim().min(1, 'Informe um nome para a conta.').max(80),
  balanceCents: z.number().int().safe(),
  includeInNetWorth: z.boolean().default(true),
  color: z.string().optional(),
  icon: z.string().optional(),
});

export type AccountInput = z.input<typeof accountInputSchema>;

export async function createAccount(input: AccountInput, database: FinanceDatabase = db): Promise<Account> {
  const values = accountInputSchema.parse(input);
  const now = new Date().toISOString();
  const account: Account = {
    ...values,
    id: createId('account'),
    externalId: 'manual',
    currency: 'BRL',
    archived: false,
    createdAt: now,
    updatedAt: now,
  };
  await database.accounts.add(account);
  return account;
}

export async function updateAccount(
  id: string,
  changes: Partial<Pick<Account, 'name' | 'kind' | 'includeInNetWorth' | 'color' | 'icon'>>,
  database: FinanceDatabase = db,
): Promise<void> {
  const account = await database.accounts.get(id);
  if (!account) throw new Error('Conta não encontrada.');
  const updated = accountInputSchema.partial().parse({ ...changes, balanceCents: account.balanceCents });
  await database.accounts.update(id, { ...updated, updatedAt: new Date().toISOString() });
}

export async function archiveAccount(id: string, archived = true, database: FinanceDatabase = db): Promise<void> {
  const count = await database.accounts.update(id, { archived, updatedAt: new Date().toISOString() });
  if (count === 0) throw new Error('Conta não encontrada.');
}

export async function listAccounts(database: FinanceDatabase = db): Promise<Account[]> {
  return database.accounts.orderBy('name').toArray();
}

export function accountKindLabel(kind: AccountKind): string {
  const labels: Record<AccountKind, string> = {
    checking: 'Conta corrente',
    savings: 'Poupança',
    credit_card: 'Cartão de crédito',
    cash: 'Dinheiro',
    investment: 'Investimentos',
    other: 'Outra conta',
  };
  return labels[kind];
}
