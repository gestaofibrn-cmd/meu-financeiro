# 9. Plano de implementação (fases)

Cada fase só termina quando: `pnpm lint && pnpm typecheck && pnpm test` verdes, e2e da fase passando, critérios de aceite do `02-funcionalidades.md` conferidos, README atualizado.

| Fase | Entrega | Funcionalidades |
|---|---|---|
| 0 | Fundação do monorepo, CI, PWA vazio instalável, design tokens | – |
| 1 | Núcleo local: banco, contas manuais, transações, categorias, dashboard básico, importação CSV/JSON | F-02, F-03, F-04 (básico), F-10 (básico), F-11 (import), F-12 (tema), F-21 |
| 2 | Proxy + sincronização MeuPluggy | F-01, mapeamento, dedupe, status de consentimento |
| 3 | Inteligência de lançamentos | F-04 (regras), F-05, F-06, F-07 |
| 4 | Cartões e previsão | F-08, F-09, dashboard completo (F-10) |
| 5 | Segurança, backup e polimento iPhone/iPad | F-11 (export/backup), F-12 (bloqueio, criptografia, privacidade), acessibilidade, desempenho |
| 6 | Patrimônio e planejamento | F-13, F-14, F-15, F-16, F-20 |
| 7 | Relatórios, insights, alertas, IR | F-17, F-18, F-19 |
| 8 | Opcionais | F-22 a F-26 |

## Fase 0: Fundação
- pnpm workspace; `apps/web`, `apps/proxy`, `packages/shared`; TypeScript strict, ESLint, Prettier, Vitest, Playwright.
- Vite PWA: manifest (nome, ícones 192/512/180, `display: standalone`, `theme-color`), service worker com app-shell offline, meta tags iOS.
- Tokens de design, tema claro/escuro, layout responsivo (tab bar/sidebar) com rotas vazias.
- CI (GitHub Actions): lint, typecheck, test, build. Deploy de preview opcional.
- **Pronto quando:** instala na Tela de Início pelo Safari e abre offline. Verificar a instalação manualmente no iPhone; cobrir service worker e abertura offline em Chromium e WebKit. As auditorias PWA do Lighthouse foram descontinuadas, então esse critério não usa mais uma nota PWA do Lighthouse.

## Fase 1: Núcleo local
- Dexie + migrações + repositórios; `money.ts` (centavos, formatação pt-BR, rateio).
- CRUD de contas manuais e transações; lista virtualizada; filtros e busca; edição e split.
- Categorias padrão pt-BR (árvore de 2 níveis) + CRUD.
- Dashboard: KPIs, rosca, barras 6 meses, maiores despesas.
- Importação CSV (assistente de colunas), JSON Pluggy; dados de demonstração marcados.
- Onboarding inicial.
- **Pronto quando:** importar 20 mil transações fictícias e navegar fluido; totais do dashboard batem com fixture.

## Fase 2: Proxy e sync
- Worker Hono conforme `04-integracao-pluggy.md`; testes com `msw`/fixtures; `wrangler.toml`; README de deploy.
- Cliente de sync, mapeadores Pluggy→modelo, `fingerprint`, upsert preservando edições, PENDING→POSTED.
- Tela de Conexões: status por banco, última atualização, consentimento; log de sync.
- Tratamento de `USER_AUTHORIZATION_EXPIRED` e rede offline.
- **Pronto quando:** sync repetida não duplica; edição manual sobrevive à sync; banco expirado mostra instruções.

## Fase 3: Inteligência de lançamentos
- Motor de regras + “aplicar a similares”; normalização de comerciante.
- Detecção e pareamento de transferências (automático/sugerido/manual).
- Orçamento mensal (+ envelopes opcionais) com alertas.
- Recorrências automáticas/manuais, contas a pagar, calendário, painel de assinaturas.
- **Pronto quando:** cenários dos testes de `06-regras-de-negocio.md` passam.

## Fase 4: Cartões e previsão
- Faturas por ciclo, parcelas e projeção, limite e alertas, pagamento de fatura como transferência.
- Fluxo de caixa e saldo projetado 30/60/90 com eventos previstos.
- Dashboard completo com “quanto posso gastar hoje”.
- **Pronto quando:** soma da fatura bate com a Pluggy (fixture) e a projeção reflete salário/aluguel/parcelas.

## Fase 5: Segurança e polimento
- Bloqueio (passkey/PIN), criptografia em repouso, modo privacidade, auto-bloqueio.
- Exportar/restaurar backup (opcionalmente criptografado), lembrete mensal de backup.
- Acessibilidade (VoiceOver, contraste, Dynamic Type), animações com `prefers-reduced-motion`, otimizações (Web Worker para agregações).
- E2E em iPhone 14 e iPad (Playwright WebKit).
- **Pronto quando:** sem desbloquear não há valores visíveis; restaurar backup reproduz os totais.

## Fase 6: Patrimônio e planejamento
- Metas e reserva de emergência; patrimônio com snapshots e bens manuais; investimentos (Pluggy + manual); dívidas e simulador; simuladores (juros compostos, FIRE, parcelamento).

## Fase 7: Relatórios, insights, IR
- Relatórios mensais/anuais/comparativos e exportação CSV/PDF; central de alertas e insights com explicação; apoio ao IR (dedutíveis, bens e direitos, pacote anual).

## Fase 8: Opcionais
Multi-perfil, câmbio, assistente de IA local/consentido, backup em nuvem E2E, Web Push.

## Riscos e planos B
| Risco | Plano B |
|---|---|
| Campo da Pluggy diferente do esperado | Adaptador isolado + fixtures reais anonimizadas + `docs/DECISOES.md` |
| iOS limpar IndexedDB | Backup periódico e importação rápida |
| Sem sync em segundo plano | Sync ao abrir/botão; push só em v3 |
| Categorização ruim no início | Regras + “aplicar a similares” + tela de revisão em lote |
| Consentimento vencido sem aviso | Alertas 30/7/1 dia e checklist no app |
