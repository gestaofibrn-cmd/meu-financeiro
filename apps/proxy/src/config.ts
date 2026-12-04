export interface ProxyBindings {
  CLIENT_ID?: string;
  CLIENT_SECRET?: string;
  ITEM_IDS?: string;
  APP_TOKEN?: string;
  ALLOWED_ORIGIN?: string;
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
  FINANCE_OWNER_USER_ID?: string;
}

export const PLUGGY_BASE_URL = 'https://api.pluggy.ai';
export const MAX_ITEMS = 5;

export function configuredItemIds(env: ProxyBindings): string[] {
  const ids = (env.ITEM_IDS ?? '').split(',').map((id) => id.trim()).filter(Boolean);
  if (ids.length === 0) throw new Error('Configure pelo menos um ITEM_ID do MeuPluggy.');
  if (ids.length > MAX_ITEMS) throw new Error(`Configure no máximo ${MAX_ITEMS} itens da Pluggy.`);
  if (ids.some((id) => !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))) {
    throw new Error('A configuração ITEM_IDS contém um identificador inválido.');
  }
  return ids;
}
