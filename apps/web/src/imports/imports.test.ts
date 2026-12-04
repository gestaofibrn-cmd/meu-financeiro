import { describe, expect, it } from 'vitest';
import { mapCsvRows, parseCsvText } from './csv';
import { parsePluggyJson } from './pluggy-json';

describe('importação local', () => {
  it('lê CSV com separador brasileiro, aspas e valores com vírgula decimal', () => {
    const rows = parseCsvText(
      '\uFEFFData;Descrição;Valor;Categoria\r\n03/12/2026;"Mercado; do bairro";-1.234,56;Supermarkets\r\n04/12/2026;"Café ""da praça""";-18,50;Restaurants',
    );
    expect(rows[0]).toEqual(['Data', 'Descrição', 'Valor', 'Categoria']);
    expect(rows[1]).toEqual(['03/12/2026', 'Mercado; do bairro', '-1.234,56', 'Supermarkets']);

    const mapped = mapCsvRows(
      rows,
      { dateIndex: 0, descriptionIndex: 1, amountIndex: 2, categoryIndex: 3 },
    );
    expect(mapped).toHaveLength(2);
    expect(mapped[0]).toMatchObject({
      date: '2026-12-03',
      description: 'Mercado; do bairro',
      amountCents: -123456,
      kind: 'expense',
      categoryId: 'cat-market-1',
    });
    expect(mapped[1]?.description).toBe('Café "da praça"');
  });

  it('importa um JSON Pluggy no formato results e preserva pendências', () => {
    const rows = parsePluggyJson(
      JSON.stringify({
        results: [
          {
            id: 'tx-1',
            date: '2026-12-03T00:00:00.000Z',
            amount: 152.3,
            type: 'DEBIT',
            description: 'Mercado',
            category: 'Supermarkets',
          },
          {
            id: 'tx-2',
            date: '2026-12-04',
            amount: 100,
            type: 'CREDIT',
            descriptionRaw: 'Salário',
            status: 'PENDING',
          },
        ],
      }),
    );
    expect(rows).toMatchObject([
      { amountCents: -15230, kind: 'expense', categoryId: 'cat-market-1', externalId: 'import:tx-1' },
      { amountCents: 10000, kind: 'income', status: 'pending', description: 'Salário' },
    ]);
  });

  it('aponta a linha que contém um valor inválido', () => {
    const rows = parseCsvText('Data,Descrição,Valor\n03/12/2026,Café,valor');
    expect(() => mapCsvRows(rows, { dateIndex: 0, descriptionIndex: 1, amountIndex: 2 })).toThrow(
      'Linha 2',
    );
  });
});
