import { getDefaultCategoryId } from '@financas/shared';
import { parseLocalizedCents } from '@financas/shared';
import type { ImportedTransaction } from '../db/transactions';

export interface CsvMapping {
  dateIndex: number;
  descriptionIndex: number;
  amountIndex: number;
  categoryIndex?: number;
  statusIndex?: number;
}

export function parseCsvText(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, '');
  if (!source.trim()) return [];
  const delimiter = detectDelimiter(source);
  const rows: string[][] = [];
  let row: string[] = [];
  let value = '';
  let quoted = false;

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char === '"' && source[index + 1] === '"') {
        value += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        value += char;
      }
      continue;
    }

    if (char === '"' && value.length === 0) quoted = true;
    else if (char === delimiter) {
      row.push(value.trim());
      value = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[index + 1] === '\n') index += 1;
      row.push(value.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      value = '';
    } else {
      value += char;
    }
  }

  if (quoted) throw new Error('O CSV contém um campo entre aspas sem fechamento.');
  row.push(value.trim());
  if (row.some((cell) => cell.length > 0)) rows.push(row);
  return rows;
}

export function mapCsvRows(
  rows: string[][],
  mapping: CsvMapping,
): ImportedTransaction[] {
  if (rows.length < 2) throw new Error('O arquivo precisa ter cabeçalho e ao menos uma linha.');
  const [headers, ...dataRows] = rows;
  validateColumn(mapping.dateIndex, headers.length, 'data');
  validateColumn(mapping.descriptionIndex, headers.length, 'descrição');
  validateColumn(mapping.amountIndex, headers.length, 'valor');
  if (mapping.categoryIndex !== undefined) validateColumn(mapping.categoryIndex, headers.length, 'categoria');
  if (mapping.statusIndex !== undefined) validateColumn(mapping.statusIndex, headers.length, 'status');

  const imported: ImportedTransaction[] = [];
  for (const [index, row] of dataRows.entries()) {
    try {
      const date = normalizeCsvDate(row[mapping.dateIndex] ?? '');
      const amountCents = parseLocalizedCents(row[mapping.amountIndex] ?? '');
      const description = (row[mapping.descriptionIndex] ?? '').trim();
      if (!description) throw new Error('falta a descrição');
      const kind = amountCents > 0 ? 'income' : 'expense';
      const categoryId = getDefaultCategoryId(kind, row[mapping.categoryIndex ?? -1] ?? '');
      const statusValue = (row[mapping.statusIndex ?? -1] ?? '').toLocaleLowerCase('pt-BR');
      imported.push({
        date,
        amountCents,
        description,
        kind,
        categoryId,
        status: /pendente|pending/.test(statusValue) ? 'pending' : 'posted',
      });
    } catch (error) {
      throw new Error(`Linha ${index + 2}: ${error instanceof Error ? error.message : 'dados inválidos'}`);
    }
  }
  return imported;
}

export function normalizeCsvDate(value: string): string {
  const input = value.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(input);
  if (iso) return validateDateParts(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const br = /^(\d{1,2})[/.](\d{1,2})[/.](\d{2}|\d{4})$/.exec(input);
  if (br) {
    const [day, month, rawYear] = br.slice(1).map(Number);
    const year = rawYear < 100 ? (rawYear >= 70 ? 1900 + rawYear : 2000 + rawYear) : rawYear;
    return validateDateParts(year, month, day);
  }
  throw new Error(`data inválida: ${input}`);
}

function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  const candidates = [',', ';', '\t'];
  let bestDelimiter = ',';
  let bestCount = -1;
  for (const delimiter of candidates) {
    let quoted = false;
    let count = 0;
    for (const char of firstLine) {
      if (char === '"') quoted = !quoted;
      else if (!quoted && char === delimiter) count += 1;
    }
    if (count > bestCount) {
      bestCount = count;
      bestDelimiter = delimiter;
    }
  }
  return bestDelimiter;
}

function validateColumn(index: number, length: number, name: string): void {
  if (!Number.isSafeInteger(index) || index < 0 || index >= length) {
    throw new Error(`Selecione uma coluna válida para ${name}.`);
  }
}

function validateDateParts(year: number, month: number, day: number): string {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() + 1 !== month ||
    date.getUTCDate() !== day
  ) {
    throw new Error('a data não existe');
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
