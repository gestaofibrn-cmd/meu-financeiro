# Fase 0: Fundação

**Contexto:** projeto descrito em `docs/` (leia `AGENTS.md`, `01`–`11`). Esta é a fase indicada em `09-plano-de-implementacao.md`. Não implemente nada de outras fases.

## Tarefas
- Criar monorepo pnpm (`apps/web`, `apps/proxy`, `packages/shared`) com TypeScript strict, ESLint, Prettier, Vitest e Playwright.
- PWA com `vite-plugin-pwa`: manifest (nome "Finanças", `display: standalone`, ícones 180/192/512 em `public/`), service worker de app-shell offline, meta tags iOS (`apple-mobile-web-app-*`, `viewport-fit=cover`).
- Tokens de design e tema claro/escuro; layout responsivo: tab bar (iPhone) e sidebar (iPad) com rotas vazias para as telas de `07-telas-e-ux.md`.
- GitHub Actions: lint, typecheck, test, build.
- Reaproveite o visual do protótipo em `referencia/prototipo/` apenas como inspiração.

## Critérios de aceite
- Instalável na Tela de Início e abre offline.
- Metadados de instalação presentes; service worker e abertura offline verificados em Chromium e WebKit. Conferir manualmente a instalação pelo Safari no iPhone. As auditorias PWA do Lighthouse foram descontinuadas; build e CI verdes.

## Entrega esperada ao final
1. Código completo no repositório, com commits convencionais.
2. `pnpm lint && pnpm typecheck && pnpm test` verdes (mostre a saída resumida).
3. Checklist dos critérios de aceite desta fase (✔/✘ com observação).
4. `docs/DECISOES.md` atualizado com suposições e divergências.
5. Instruções curtas: como rodar, como testar no iPhone/iPad.
