export function createId(prefix: string): string {
  const randomId = globalThis.crypto?.randomUUID?.();
  return `${prefix}-${randomId ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`}`;
}

export function createFingerprint(parts: Array<string | number | undefined>): string {
  return parts
    .map((part) => String(part ?? '').trim().toLocaleLowerCase('pt-BR'))
    .join('|')
    .replace(/\s+/g, ' ');
}
