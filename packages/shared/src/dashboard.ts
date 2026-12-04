import type { Account, Category, Transaction } from './models';

export interface DashboardMonth {
  month: string;
  incomeCents: number;
  expenseCents: number;
}

export interface CategorySpend {
  categoryId: string;
  name: string;
  color: string;
  amountCents: number;
}

export interface TopExpense {
  id: string;
  description: string;
  date: string;
  amountCents: number;
  categoryId?: string;
}

export interface DashboardSummary {
  balanceCents: number;
  incomeCents: number;
  expenseCents: number;
  resultCents: number;
  byCategory: CategorySpend[];
  months: DashboardMonth[];
  topExpenses: TopExpense[];
}

export function calculateDashboard(
  accounts: Account[],
  transactions: Transaction[],
  categories: Category[],
  selectedMonth: string,
): DashboardSummary {
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const balanceCents = accounts
    .filter((account) => !account.archived && account.includeInNetWorth)
    .reduce((sum, account) => sum + account.balanceCents, 0);
  const eligible = transactions.filter(
    (transaction) =>
      transaction.status === 'posted' && !transaction.ignored && transaction.kind !== 'transfer',
  );
  const selected = eligible.filter((transaction) => transaction.date.startsWith(selectedMonth));
  const incomeCents = selected.reduce(
    (sum, transaction) =>
      sum + (transaction.kind === 'income' && transaction.amountCents > 0 ? transaction.amountCents : 0),
    0,
  );
  const expenseCents = selected.reduce(
    (sum, transaction) =>
      sum + (transaction.kind === 'expense' && transaction.amountCents < 0 ? Math.abs(transaction.amountCents) : 0),
    0,
  );

  const spend = new Map<string, number>();
  for (const transaction of selected) {
    if (transaction.kind !== 'expense' || transaction.amountCents >= 0) continue;
    for (const split of transaction.splits ?? [
      { categoryId: transaction.categoryId ?? 'cat-other-1', amountCents: transaction.amountCents },
    ]) {
      const categoryId = split.categoryId || 'cat-other-1';
      spend.set(categoryId, (spend.get(categoryId) ?? 0) + Math.abs(split.amountCents));
    }
  }

  const byCategory = [...spend.entries()]
    .map(([categoryId, amountCents]) => {
      const category = categoryById.get(categoryId);
      return {
        categoryId,
        name: category?.name ?? 'Outros',
        color: category?.color ?? '#839189',
        amountCents,
      };
    })
    .sort((left, right) => right.amountCents - left.amountCents);

  const months = makeMonthRange(selectedMonth, 6).map((month) => {
    const monthTransactions = eligible.filter((transaction) => transaction.date.startsWith(month));
    return {
      month,
      incomeCents: monthTransactions.reduce(
        (sum, transaction) =>
          sum + (transaction.kind === 'income' && transaction.amountCents > 0 ? transaction.amountCents : 0),
        0,
      ),
      expenseCents: monthTransactions.reduce(
        (sum, transaction) =>
          sum + (transaction.kind === 'expense' && transaction.amountCents < 0 ? Math.abs(transaction.amountCents) : 0),
        0,
      ),
    };
  });

  const topExpenses = selected
    .filter((transaction) => transaction.kind === 'expense' && transaction.amountCents < 0)
    .map((transaction) => ({
      id: transaction.id,
      description: transaction.description,
      date: transaction.date,
      amountCents: Math.abs(transaction.amountCents),
      categoryId: transaction.categoryId,
    }))
    .sort((left, right) => right.amountCents - left.amountCents)
    .slice(0, 5);

  return {
    balanceCents,
    incomeCents,
    expenseCents,
    resultCents: incomeCents - expenseCents,
    byCategory,
    months,
    topExpenses,
  };
}

export function makeMonthRange(endMonth: string, count: number): string[] {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(endMonth)) throw new Error('Mês inválido. Use AAAA-MM.');
  if (!Number.isSafeInteger(count) || count < 1) throw new Error('A quantidade de meses é inválida.');
  const [year, month] = endMonth.split('-').map(Number);
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1 - (count - index - 1), 1));
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
  });
}
