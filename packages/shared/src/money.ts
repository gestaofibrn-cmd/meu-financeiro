export function formatMoneyCents(amountCents: number): string {
  assertSafeInteger(amountCents, 'amountCents');
  const absoluteCents = Math.abs(amountCents);
  const reais = Math.floor(absoluteCents / 100);
  const cents = absoluteCents % 100;
  const formatted = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(reais + cents / 100);

  return amountCents < 0 ? `-${formatted}` : formatted;
}

export function parsePlainCents(value: string | number): number {
  const input = String(value).trim();
  const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(input);
  if (!match) throw new Error(`Valor inválido: ${input}`);

  return decimalPartsToCents(match[1] === '-', match[2], match[3] ?? '');
}

export function parseLocalizedCents(value: string): number {
  const original = value.trim();
  const wrappedNegative = original.startsWith('(') && original.endsWith(')');
  const cleaned = original
    .trim()
    .replace(/R\$/gi, '')
    .replace(/[$€£]/g, '')
    .replace(/[\s\u00a0]/g, '')
    .replace(/[()]/g, '');
  if (!cleaned) throw new Error('Informe um valor.');

  const negative = wrappedNegative || cleaned.startsWith('-');
  const unsigned = cleaned.replace(/^[+-]/, '');
  const lastComma = unsigned.lastIndexOf(',');
  const lastDot = unsigned.lastIndexOf('.');
  const normalized =
    lastComma >= 0 && lastDot >= 0
      ? lastComma > lastDot
        ? unsigned.replace(/\./g, '').replace(',', '.')
        : unsigned.replace(/,/g, '')
      : lastComma >= 0
        ? unsigned.replace(/\./g, '').replace(',', '.')
        : unsigned;
  const match = /^(\d+)(?:\.(\d+))?$/.exec(normalized);
  if (!match) throw new Error(`Valor inválido: ${value}`);

  return decimalPartsToCents(negative, match[1], match[2] ?? '');
}

export function allocateCents(totalCents: number, weights: number[]): number[] {
  assertSafeInteger(totalCents, 'totalCents');
  if (weights.length === 0) throw new Error('Informe ao menos uma parte.');
  for (const weight of weights) {
    assertSafeInteger(weight, 'weight');
    if (weight < 0) throw new Error('Os pesos não podem ser negativos.');
  }

  const weightTotal = weights.reduce((sum, weight) => sum + BigInt(weight), 0n);
  if (weightTotal === 0n) throw new Error('A soma dos pesos precisa ser maior que zero.');

  const sign = totalCents < 0 ? -1n : 1n;
  const absoluteTotal = BigInt(Math.abs(totalCents));
  const allocations = weights.map((weight, index) => {
    const numerator = absoluteTotal * BigInt(weight);
    return {
      index,
      amount: numerator / weightTotal,
      remainder: numerator % weightTotal,
    };
  });
  const assigned = allocations.reduce((sum, part) => sum + part.amount, 0n);
  let remaining = absoluteTotal - assigned;

  const byLargestRemainder = [...allocations].sort((left, right) => {
    if (left.remainder === right.remainder) return left.index - right.index;
    return left.remainder > right.remainder ? -1 : 1;
  });
  for (let index = 0; remaining > 0n; index += 1, remaining -= 1n) {
    byLargestRemainder[index].amount += 1n;
  }

  return allocations.map((part) => Number(part.amount * sign));
}

export function splitEvenlyCents(totalCents: number, parts: number): number[] {
  assertSafeInteger(parts, 'parts');
  if (parts < 1) throw new Error('O número de partes precisa ser maior que zero.');
  return allocateCents(totalCents, Array.from({ length: parts }, () => 1));
}

function decimalPartsToCents(negative: boolean, whole: string, fraction: string): number {
  const padded = fraction.padEnd(3, '0');
  let cents = BigInt(whole) * 100n + BigInt(padded.slice(0, 2) || '0');
  if (Number(padded[2] ?? 0) >= 5) cents += 1n;
  if (negative) cents = -cents;
  const result = Number(cents);
  assertSafeInteger(result, 'valor convertido');
  return result;
}

function assertSafeInteger(value: number, name: string): void {
  if (!Number.isSafeInteger(value)) throw new Error(`${name} precisa ser um inteiro seguro.`);
}
