import type { Category } from './models';

const palette = {
  home: '#d38b5d',
  market: '#8eaa69',
  restaurants: '#dc8065',
  transport: '#739db0',
  health: '#b77f91',
  leisure: '#9d85ba',
  education: '#c09a58',
  subscriptions: '#77947f',
  shopping: '#c77983',
  pets: '#b08c67',
  income: '#176b59',
  transfer: '#70828a',
  other: '#839189',
};

const categoryGroups: Array<{
  id: string;
  name: string;
  kind: Category['kind'];
  color: string;
  icon: string;
  children: string[];
  essential?: boolean;
}> = [
  { id: 'cat-home', name: 'Moradia', kind: 'expense', color: palette.home, icon: '⌂', children: ['Aluguel', 'Contas da casa', 'Manutenção'], essential: true },
  { id: 'cat-market', name: 'Mercado', kind: 'expense', color: palette.market, icon: '◒', children: ['Supermercado', 'Feira', 'Padaria'], essential: true },
  { id: 'cat-food-out', name: 'Restaurantes', kind: 'expense', color: palette.restaurants, icon: '♨', children: ['Restaurante', 'Delivery', 'Café'] },
  { id: 'cat-transport', name: 'Transporte', kind: 'expense', color: palette.transport, icon: '↗', children: ['Combustível', 'Aplicativos', 'Transporte público'], essential: true },
  { id: 'cat-health', name: 'Saúde', kind: 'expense', color: palette.health, icon: '✚', children: ['Plano de saúde', 'Farmácia', 'Consultas'], essential: true },
  { id: 'cat-leisure', name: 'Lazer', kind: 'expense', color: palette.leisure, icon: '✳', children: ['Entretenimento', 'Viagens', 'Hobbies'] },
  { id: 'cat-education', name: 'Educação', kind: 'expense', color: palette.education, icon: '▤', children: ['Cursos', 'Livros'] },
  { id: 'cat-subs', name: 'Assinaturas', kind: 'expense', color: palette.subscriptions, icon: '↻', children: ['Streaming', 'Serviços digitais'] },
  { id: 'cat-shopping', name: 'Compras', kind: 'expense', color: palette.shopping, icon: '◇', children: ['Roupas', 'Casa', 'Eletrônicos'] },
  { id: 'cat-pets', name: 'Pets', kind: 'expense', color: palette.pets, icon: '♡', children: ['Ração', 'Veterinário'] },
  { id: 'cat-income', name: 'Receitas', kind: 'income', color: palette.income, icon: '↙', children: ['Salário', 'Freelance', 'Rendimentos'] },
  { id: 'cat-other-income', name: 'Outros recebimentos', kind: 'income', color: palette.income, icon: '+', children: ['Reembolso', 'Presente'] },
  { id: 'cat-transfer', name: 'Transferências', kind: 'transfer', color: palette.transfer, icon: '⇄', children: ['Entre minhas contas'] },
  { id: 'cat-other', name: 'Outros', kind: 'expense', color: palette.other, icon: '•••', children: ['Sem categoria'] },
];

export function makeDefaultCategories(): Category[] {
  return categoryGroups.flatMap((group) => [
    {
      id: group.id,
      name: group.name,
      kind: group.kind,
      color: group.color,
      icon: group.icon,
      essential: group.essential,
      archived: false,
    },
    ...group.children.map((name, index) => ({
      id: `${group.id}-${index + 1}`,
      parentId: group.id,
      name,
      kind: group.kind,
      color: group.color,
      icon: group.icon,
      essential: group.essential,
      archived: false,
    })),
  ]);
}

export function getDefaultCategoryId(kind: Category['kind'], rawCategory?: string): string {
  const value = (rawCategory ?? '').toLocaleLowerCase('pt-BR');
  if (kind === 'income') {
    if (value.includes('salary') || value.includes('salário') || value.includes('salary')) {
      return 'cat-income-1';
    }
    return 'cat-other-income-1';
  }
  if (kind === 'transfer') return 'cat-transfer-1';
  if (/market|supermarket|grocer|mercado/.test(value)) return 'cat-market-1';
  if (/restaurant|eating out|restaurante|ifood/.test(value)) return 'cat-food-out-2';
  if (/transport|uber|taxi|gas station/.test(value)) return 'cat-transport-2';
  if (/housing|rent|moradia|aluguel/.test(value)) return 'cat-home-1';
  if (/health|pharmacy|sa[uú]de|farmácia/.test(value)) return 'cat-health-2';
  if (/stream|subscription|assinatura|netflix|spotify/.test(value)) return 'cat-subs-1';
  if (/education|educa[cç][aã]o|curso/.test(value)) return 'cat-education-1';
  if (/entertainment|leisure|lazer/.test(value)) return 'cat-leisure-1';
  return 'cat-other-1';
}
