# 3. Arquitetura

## Visão geral
```
iPhone/iPad (PWA)                         Cloudflare Worker (proxy)          Pluggy
┌───────────────────────────┐   HTTPS    ┌──────────────────────┐  HTTPS   ┌──────────┐
│ React UI                  │ ─────────▶ │ /v1/sync  /v1/item   │ ───────▶ │ api.pluggy.ai
│ Zustand (estado de UI)    │  Bearer    │ guarda CLIENT_ID,    │ X-API-KEY│ MeuPluggy item
│ Dexie/IndexedDB (dados)   │ ◀───────── │ SECRET, ITEM_ID      │ ◀─────── │
│ Service Worker (offline)  │   JSON     │ sem banco (stateless)│          └──────────┘
└───────────────────────────┘            └──────────────────────┘
```

## Decisões
1. **Local-first.** A fonte da verdade é o IndexedDB do aparelho. O proxy só repassa dados; não persiste nada financeiro.
2. **Proxy obrigatório.** O Client Secret nunca vai ao navegador; o proxy também resolve CORS e normaliza respostas.
3. **Dinheiro em centavos inteiros** e datas ISO `YYYY-MM-DD` (fuso America/Sao_Paulo) para transações; timestamps UTC para metadados.
4. **Regras de negócio puras** em `packages/shared`, reusáveis e testáveis sem DOM.
5. **Migrações versionadas** do Dexie; exportação inclui `schemaVersion`.
6. **Cache de app-shell** via service worker (stale-while-revalidate para assets; dados vêm do IndexedDB, não do cache HTTP).
7. **Worker de UI** (Web Worker) para cálculos pesados (relatórios, projeções) com muitos dados.

## Estrutura do repositório
```
apps/web        PWA (Vite + React)
  src/app       rotas, layout (tab bar iPhone / sidebar iPad)
  src/features  contas, transacoes, categorias, orcamento, cartoes, recorrencias,
                fluxo-caixa, metas, patrimonio, investimentos, dividas, relatorios,
                insights, ir, config, onboarding
  src/db        schema Dexie, migrações, repositórios
  src/sync      cliente do proxy, motor de sync, mapeadores Pluggy→modelo
apps/proxy      Worker (Hono): /v1/sync, /v1/item, /v1/health
packages/shared tipos Zod, money.ts, regras (categorizar, transferencias, recorrencias,
                orcamento, cartao, projecao, patrimonio, simuladores)
docs/           este pacote + DECISOES.md
```

## Limitações do iOS/PWA a respeitar
- Sem sync em segundo plano confiável: sincronizar ao abrir e por botão.
- Push Web só no app instalado na Tela de Início (iOS 16.4+; confirmar na documentação atual da Apple antes de usar).
- Armazenamento pode ser descartado em condições extremas: oferecer backup/exportação e lembrete mensal.
- Sem acesso a Face ID direto: usar WebAuthn/passkey com verificação do usuário.
- `beforeinstallprompt` não existe no iOS: onboarding explica Compartilhar → Adicionar à Tela de Início.
- Evitar `localStorage` para dados financeiros (tamanho e sem criptografia); usar IndexedDB.

## Desempenho
- Meta: 20 mil transações, abrir em < 1s, rolagem 60fps (virtualização com `@tanstack/react-virtual`).
- Índices compostos no Dexie (ver `05-modelo-de-dados.md`); agregações mensais pré-calculadas e invalidadas por mudança.

## Observabilidade
- Log local de sync (últimas 50 execuções) visível em Configurações → Diagnóstico.
- Sem telemetria de terceiros.
