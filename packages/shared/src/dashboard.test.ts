import { describe, expect, it } from 'vitest';
import { calculateDashboard } from './dashboard';
import type { Account, Category, Transaction } from './models';

const accounts: Account[] = [
  {
    id: 'checking',
    externalId: 'manual',
    kind: 'checking',
    name: 'Conta principal',
    balanceCents: 0,
    currency: 'BRL',
    includeInNetWorth: true,
    archived: false,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
];

const categories: Category[] = [
  {
    id: 'salary',
    name: 'Salário',
    kind: 'income',
    color: '#176b59',
    icon: '↗',
    archived: false,
  },
  {
    id: 'home',
    name: 'Moradia',
    kind: 'expense',
    color: '#d38b5d',
    icon: '⌂',
    archived: false,
  },
  {
    id: 'food',
    name: 'Mercado',
    kind: 'expense',
    color: '#8eaa69',
    icon: '◒',
    archived: false,
  },
];

function transaction(
  id: string,
  amountCents: number,
  categoryId: string,
  overrides: Partial<Transaction> = {},
): Transaction {
  return {
    id,
    externalId: 'manual',
    accountId: 'checking',
    date: '2026-12-10',
    amountCents,
    description: id,
    status: 'posted',
    kind: amountCents < 0 ? 'expense' : 'income',
    categoryId,
    tags: [],
    ignored: false,
    fingerprint: id,
    userEdited: {},
    createdAt: '2026-12-10T12:00:00.000Z',
    updatedAt: '2026-12-10T12:00:00.000Z',
    ...overrides,
  };
}

describe('resumo do dashboard', () => {
  it('reproduz o caso dourado de receita, aluguel e mercado', () => {
    const summary = calculateDashboard(
      accounts,
      [
        transaction('salario', 850000, 'salary'),
        transaction('aluguel', -220000, 'home'),
        transaction('mercado', -120000, 'food'),
      ],
      categories,
      '2026-12',
    );

    expect(summary.resultCents).toBe(510000);
    expect(summary.incomeCents).toBe(850000);
    expect(summary.expenseCents).toBe(340000);
  });

  it('exclui transações ignoradas e transferências dos totais', () => {
    const summary = calculateDashboard(
      accounts,
      [
        transaction('salario', 100000, 'salary'),
        transaction('ignorada', -10000, 'food', { ignored: true }),
        transaction('transferencia', -50000, 'home', { kind: 'transfer' }),
      ],
      categories,
      '2026-12',
    );

    expect(summary.incomeCents).toBe(100000);
    expect(summary.expenseCents).toBe(0);
    expect(summary.resultCents).toBe(100000);
  });

  it('divide os gastos conforme as categorias de um split', () => {
    const summary = calculateDashboard(
      accounts,
      [
        transaction('compra-dividida', -10000, 'home', {
          splits: [
            { categoryId: 'home', amountCents: -4000 },
            { categoryId: 'food', amountCents: -6000 },
          ],
        }),
      ],
      categories,
      '2026-12',
    );

    expect(summary.byCategory).toEqual([
      { categoryId: 'food', name: 'Mercado', color: '#8eaa69', amountCents: 6000 },
      { categoryId: 'home', name: 'Moradia', color: '#d38b5d', amountCents: 4000 },
    ]);
  });
});
