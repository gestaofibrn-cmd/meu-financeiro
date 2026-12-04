# Fase 5: Segurança, backup e polimento

**Contexto:** projeto descrito em `docs/` (leia `AGENTS.md`, `01`–`11`). Esta é a fase indicada em `09-plano-de-implementacao.md`. Não implemente nada de outras fases.

## Tarefas
- Bloqueio por passkey (WebAuthn) ou PIN, auto-bloqueio, modo privacidade persistente, criptografia em repouso (WebCrypto AES-GCM) conforme `08-seguranca-e-privacidade.md`.
- Exportar/restaurar backup JSON (criptografia opcional), lembrete mensal, importação OFX.
- Acessibilidade (VoiceOver, contraste AA, alvos 44px, Dynamic Type, reduced motion).
- Desempenho (Web Worker para agregações, virtualização), CSP, auditoria de dependências.
- E2E Playwright WebKit em iPhone 390×844 e iPad 1180×820.

## Critérios de aceite
F-11, F-12 completos; sem desbloquear nenhum valor visível; restaurar backup reproduz totais; axe sem violações graves.

## Entrega esperada ao final
1. Código completo no repositório, com commits convencionais.
2. `pnpm lint && pnpm typecheck && pnpm test` verdes (mostre a saída resumida).
3. Checklist dos critérios de aceite desta fase (✔/✘ com observação).
4. `docs/DECISOES.md` atualizado com suposições e divergências.
5. Instruções curtas: como rodar, como testar no iPhone/iPad.
