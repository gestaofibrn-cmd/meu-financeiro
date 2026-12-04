import { getDefaultCategoryId, parsePlainCents } from '@financas/shared';
import type { ImportedTransaction } from '../db/transactions';
import { normalizeCsvDate } from './csv';

interface PluggyTransactionLike {
  id?: unknown;
  date?: unknown;
  amount?: unknown;
  type?: unknown;
  description?: unknown;
  descriptionRaw?: unknown;
  category?: unknown;
  status?: unknown;
}

export function parsePluggyJson(source: string): ImportedTransaction[] {
  const parsed: unknown = JSON.parse(source);
  const rows = Array.isArray(parsed)
    ? parsed
    : typeof parsed === 'object' && parsed !== null && 'results' in parsed && Array.isArray(parsed.results)
      ? parsed.results
      : [];
  if (!rows.length) throw new Error('O JSON não contém transações.');

  return rows.map((raw, index) => {
    if (typeof raw !== 'object' || raw === null) throw new Error(`Transação ${index + 1} inválida.`);
    const row = raw as PluggyTransactionLike;
    const rawDate = stringField(row.date);
    let date: string;
    try { date = normalizeCsvDate(rawDate.slice(0, 10)); }
    catch { throw new Error(`Transação ${index + 1}: data inválida.`); }
    const rawAmount = row.amount;
    if (typeof rawAmount !== 'number' && typeof rawAmount !== 'string') {
      throw new Error(`Transação ${index + 1}: valor inválido.`);
    }
    let amountCents = parsePlainCents(rawAmount);
    const rawType = stringField(row.type).toLocaleUpperCase('pt-BR');
    if (rawType === 'DEBIT') amountCents = -Math.abs(amountCents);
    if (rawType === 'CREDIT') amountCents = Math.abs(amountCents);
    if (amountCents === 0) throw new Error(`Transação ${index + 1}: valor zerado.`);

    const kind = /TRANSFER/.test(rawType)
      ? 'transfer'
      : amountCents > 0
        ? 'income'
        : 'expense';
    const description = stringField(row.description) || stringField(row.descriptionRaw) || 'Sem descrição';
    const categoryId = getDefaultCategoryId(kind, stringField(row.category));
    return {
      date,
      amountCents,
      description,
      descriptionRaw: stringField(row.descriptionRaw) || undefined,
      kind,
      categoryId,
      status: stringField(row.status).toLocaleUpperCase('pt-BR') === 'PENDING' ? 'pending' : 'posted',
      externalId: row.id === undefined ? undefined : `import:${String(row.id)}`,
    };
  });
}

function stringField(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}
