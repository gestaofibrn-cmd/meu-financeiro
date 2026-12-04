# Fase 2: Proxy e sincronização MeuPluggy

**Contexto:** projeto descrito em `docs/` (leia `AGENTS.md`, `01`–`11`). Esta é a fase indicada em `09-plano-de-implementacao.md`. Não implemente nada de outras fases.

## Tarefas
- `apps/proxy` (Cloudflare Worker + Hono) conforme contrato de `04-integracao-pluggy.md`: `/v1/health`, `/v1/items`, `/v1/sync`; auth Bearer em tempo constante, CORS restrito, cache da apiKey, paginação, falhas isoladas por item, rate limit, `wrangler.toml` e `.dev.vars.example`.
- Testes do proxy com msw simulando a Pluggy (inclui 401 com renovação, item expirado, falha parcial).
- Cliente de sync no app, mapeadores Pluggy→modelo (normalização de sinal por `type`), `fingerprint`, upsert preservando edições do usuário, PENDING→POSTED, `sync_log`.
- Tela Conexões: status por banco, última atualização, `consentExpiresAt` com alertas 30/7/1 dia, tratamento de `USER_AUTHORIZATION_EXPIRED` com passo a passo de renovação.
- Sincronização ao abrir (se > 6h) e por botão/puxar para atualizar; modo offline gracioso.
- Verifique na documentação atual da Pluggy os nomes de campos e parâmetros marcados **(verificar)** e registre divergências.

## Critérios de aceite
F-01; casos dourados 5, 6, 7 e 10; sync repetida sem duplicatas; nenhum segredo no front-end.

## Entrega esperada ao final
1. Código completo no repositório, com commits convencionais.
2. `pnpm lint && pnpm typecheck && pnpm test` verdes (mostre a saída resumida).
3. Checklist dos critérios de aceite desta fase (✔/✘ com observação).
4. `docs/DECISOES.md` atualizado com suposições e divergências.
5. Instruções curtas: como rodar, como testar no iPhone/iPad.
