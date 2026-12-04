export const projectLocale = 'pt-BR' as const;
export const projectCurrency = 'BRL' as const;
export const projectTimeZone = 'America/Sao_Paulo' as const;

export type AmountCents = number;

export * from './categories';
export * from './dashboard';
export * from './models';
export * from './money';
export * from './fixtures';
