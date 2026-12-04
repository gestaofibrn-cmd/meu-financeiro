import { describe, expect, it } from 'vitest';
import { allocateCents, formatMoneyCents, parseLocalizedCents, parsePlainCents } from './money';

describe('dinheiro em centavos', () => {
  it('formata inteiros em centavos como BRL', () => {
    expect(formatMoneyCents(123456)).toBe('R$ 1.234,56');
    expect(formatMoneyCents(-990)).toBe('-R$ 9,90');
  });

  it('converte decimal simples sem fazer cálculo financeiro em ponto flutuante', () => {
    expect(parsePlainCents('152.30')).toBe(15230);
    expect(parsePlainCents('-152.30')).toBe(-15230);
    expect(parsePlainCents('0.01')).toBe(1);
    expect(() => parsePlainCents('valor')).toThrow();
  });

  it('converte formatos brasileiros de CSV', () => {
    expect(parseLocalizedCents('1.234,56')).toBe(123456);
    expect(parseLocalizedCents('-R$ 45,90')).toBe(-4590);
    expect(parseLocalizedCents('152.30')).toBe(15230);
    expect(parseLocalizedCents('$1,234.56')).toBe(123456);
    expect(parseLocalizedCents('(R$ 9,90)')).toBe(-990);
  });

  it('divide R$ 100,00 em três partes pelo método do maior resto', () => {
    expect(allocateCents(10000, [1, 1, 1])).toEqual([3334, 3333, 3333]);
  });

  it('mantém o total em rateios ponderados e com sinal negativo', () => {
    const parts = allocateCents(-101, [2, 1, 1]);
    expect(parts).toEqual([-51, -25, -25]);
    expect(parts.reduce((sum, value) => sum + value, 0)).toBe(-101);
  });
});
