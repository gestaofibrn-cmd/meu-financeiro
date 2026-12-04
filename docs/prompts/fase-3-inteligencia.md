# Fase 3: Inteligência de lançamentos

**Contexto:** projeto descrito em `docs/` (leia `AGENTS.md`, `01`–`11`). Esta é a fase indicada em `09-plano-de-implementacao.md`. Não implemente nada de outras fases.

## Tarefas
- Motor de regras de categorização com precedência de `06` §6.2, normalização de comerciante, "aplicar a similares", revisão em lote de "sem categoria".
- Detecção de transferências e pagamento de fatura (§6.3), com pareamento automático/sugerido/manual e exclusão dos totais.
- Orçamento mensal por categoria (+ modo envelopes/rollover), alertas 80%/100%, "posso gastar por dia", copiar mês.
- Recorrências automáticas e manuais, contas a pagar, calendário, painel de assinaturas e alerta de aumento de preço.
- TDD: escreva primeiro os testes unitários dos cenários.

## Critérios de aceite
F-04 (completo), F-05, F-06, F-07; casos dourados 2 e 9.

## Entrega esperada ao final
1. Código completo no repositório, com commits convencionais.
2. `pnpm lint && pnpm typecheck && pnpm test` verdes (mostre a saída resumida).
3. Checklist dos critérios de aceite desta fase (✔/✘ com observação).
4. `docs/DECISOES.md` atualizado com suposições e divergências.
5. Instruções curtas: como rodar, como testar no iPhone/iPad.
