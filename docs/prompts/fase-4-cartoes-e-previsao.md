# Fase 4: Cartões, faturas e previsão

**Contexto:** projeto descrito em `docs/` (leia `AGENTS.md`, `01`–`11`). Esta é a fase indicada em `09-plano-de-implementacao.md`. Não implemente nada de outras fases.

## Tarefas
- Faturas por ciclo de fechamento/vencimento, vínculo compra→fatura, parcelas com projeção e substituição pelo real, limite usado/disponível, alerta > 80%.
- Pagamento de fatura como transferência.
- Fluxo de caixa: saldo projetado 30/60/90 dias usando recorrências, contas a pagar, faturas e parcelas, sem duplicar previstos com reais; menor saldo previsto e alerta.
- Dashboard completo (próximos vencimentos, "quanto posso gastar hoje", alertas).

## Critérios de aceite
F-08, F-09, F-10 (completo); casos dourados 3 e 4.

## Entrega esperada ao final
1. Código completo no repositório, com commits convencionais.
2. `pnpm lint && pnpm typecheck && pnpm test` verdes (mostre a saída resumida).
3. Checklist dos critérios de aceite desta fase (✔/✘ com observação).
4. `docs/DECISOES.md` atualizado com suposições e divergências.
5. Instruções curtas: como rodar, como testar no iPhone/iPad.
