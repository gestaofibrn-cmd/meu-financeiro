import { makeDefaultCategories } from '../categories';
import type { Account, Transaction } from '../models';

export interface DemoDataset {
  accounts: Account[];
  categories: ReturnType<typeof makeDefaultCategories>;
  transactions: Transaction[];
}

const demoCategories = [
  { id: 'cat-home-1', name: 'Aluguel', kind: 'expense' as const, amount: -220000 },
  { id: 'cat-market-1', name: 'Supermercado', kind: 'expense' as const, amount: -23500 },
  { id: 'cat-food-out-2', name: 'Delivery', kind: 'expense' as const, amount: -6200 },
  { id: 'cat-transport-2', name: 'Aplicativos', kind: 'expense' as const, amount: -4800 },
  { id: 'cat-health-2', name: 'Farmácia', kind: 'expense' as const, amount: -7200 },
  { id: 'cat-subs-1', name: 'Streaming', kind: 'expense' as const, amount: -5590 },
  { id: 'cat-education-1', name: 'Cursos', kind: 'expense' as const, amount: -12900 },
  { id: 'cat-income-1', name: 'Salário', kind: 'income' as const, amount: 850000 },
];

export function createDemoDataset(count = 240, now = new Date()): DemoDataset {
  if (!Number.isSafeInteger(count) || count < 1 || count > 100_000) {
    throw new Error('A demonstração precisa conter entre 1 e 100.000 transações.');
  }

  const categories = makeDefaultCategories();
  const transactions = Array.from({ length: count }, (_, index) => {
    const monthOffset = index % 12;
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthOffset, 1 + (index % 27)));
    const monthDate = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
    const type = demoCategories[index % demoCategories.length];
    const amountCents = type.amount + (type.kind === 'expense' ? -((index * 193) % 3200) : 0);
    const createdAt = `${monthDate}T12:00:00.000Z`;
    const id = `demo-tx-${String(index + 1).padStart(6, '0')}`;

    return {
      id,
      externalId: `demo:${id}`,
      accountId: 'demo-checking',
      date: monthDate,
      amountCents,
      description: type.name,
      merchant: type.name,
      categoryId: type.id,
      status: index % 97 === 0 ? ('pending' as const) : ('posted' as const),
      kind: type.kind,
      tags: [],
      ignored: false,
      fingerprint: `demo|${monthDate}|${type.id}|${index}`,
      userEdited: {},
      createdAt,
      updatedAt: createdAt,
    } satisfies Transaction;
  });

  const balanceCents = transactions.reduce(
    (sum, transaction) => sum + (transaction.status === 'posted' ? transaction.amountCents : 0),
    0,
  );
  const timestamp = now.toISOString();
  const accounts: Account[] = [
    {
      id: 'demo-checking',
      externalId: 'manual',
      kind: 'checking',
      name: 'Conta de demonstração',
      balanceCents,
      currency: 'BRL',
      includeInNetWorth: true,
      archived: false,
      color: '#176b59',
      icon: '▤',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
  ];

  return { accounts, categories, transactions };
}
