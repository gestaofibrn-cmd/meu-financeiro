# AGENTS.md: regras permanentes do projeto

Projeto: PWA de finanças pessoais, local-first, com sincronização via MeuPluggy (Open Finance). Uso por uma única pessoa, iPhone/iPad (Safari, instalado na Tela de Início).

## Stack obrigatória
- Front: React 18 + TypeScript (strict) + Vite + `vite-plugin-pwa` + Tailwind CSS. Estado: Zustand. Dados locais: Dexie (IndexedDB). Validação: Zod. Gráficos: Recharts (ou visx). Datas: date-fns. Dinheiro: inteiros em centavos (nunca float).
- Proxy: Cloudflare Worker em TypeScript (Hono). Sem banco no MVP (stateless).
- Testes: Vitest (unidade), Testing Library, Playwright (e2e, viewport iPhone e iPad).
- Monorepo pnpm: `apps/web`, `apps/proxy`, `packages/shared` (tipos Zod, regras de negócio puras).

## Regras
1. Idioma da interface e dos textos: português do Brasil. Moeda BRL, datas dd/mm/aaaa, fuso America/Sao_Paulo.
2. Valores monetários SEMPRE em centavos inteiros (`amountCents`). Formatar só na camada de UI.
3. Regras de negócio ficam em `packages/shared` como funções puras e 100% testadas. A UI não calcula nada.
4. Nenhum segredo no front-end ou no git. Segredos do proxy só via `wrangler secret`. Commitar apenas `.env.example`.
5. Offline-first: o app abre e funciona sem rede com os últimos dados. Sync é uma ação, não um requisito para navegar.
6. Acessibilidade: contraste AA, alvos de toque ≥ 44px, suporte a Dynamic Type (rem), VoiceOver (rótulos ARIA), `prefers-reduced-motion`, modo claro/escuro.
7. Layout responsivo: iPhone (uma coluna + tab bar) e iPad (sidebar + painéis, retrato e paisagem). Respeitar `safe-area-inset-*`.
8. Cada fase termina com: `pnpm lint && pnpm typecheck && pnpm test` verdes, README atualizado e lista do que foi entregue vs. critérios de aceite.
9. Não adicionar dependências sem justificar em `docs/DECISOES.md`. Preferir poucas e maduras.
10. Antes de usar um endpoint da Pluggy, conferir a doc atual; nunca inventar campos. Se algo for incerto, isolar atrás de um adaptador e deixar um TODO explícito.
11. Commits pequenos e descritivos (Conventional Commits).
12. Se faltar informação, assumir o padrão mais simples, registrar a suposição em `docs/DECISOES.md` e seguir; só perguntar se bloquear.

## Definição de pronto (qualquer tarefa)
Código tipado, testes, estados de carregando/vazio/erro tratados, funciona offline, sem warnings no console, testado em viewport 390×844 e 1180×820.
