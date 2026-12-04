import { describe, expect, it } from 'vitest';
import { projectCurrency, projectLocale, projectTimeZone } from './index';

describe('configuração compartilhada do produto', () => {
  it('define Brasil, real e horário de São Paulo como padrão', () => {
    expect([projectLocale, projectCurrency, projectTimeZone]).toEqual([
      'pt-BR',
      'BRL',
      'America/Sao_Paulo',
    ]);
  });
});
