# Fase 1: Núcleo local

**Contexto:** projeto descrito em `docs/` (leia `AGENTS.md`, `01`–`11`). Esta é a fase indicada em `09-plano-de-implementacao.md`. Não implemente nada de outras fases.

## Tarefas
- Implementar `05-modelo-de-dados.md` no Dexie com migração v1, repositórios e `money.ts` (centavos, formatação pt-BR, rateio por maior resto).
- Contas manuais, CRUD de transações (incl. split e edição em lote), lista virtualizada, busca e filtros.
- Categorias padrão pt-BR em árvore de 2 níveis, com CRUD e mesclagem.
- Dashboard básico (saldo, resultado do mês, rosca por categoria, barras 6 meses, maiores despesas, seletor de mês, modo privacidade).
- Importação CSV (assistente de mapeamento de colunas) e JSON no formato da Pluggy; dados de demonstração com marca visível; onboarding inicial.
- Fixtures em `packages/shared/fixtures/` (12 meses fictícios, inclui 20 mil transações para teste de desempenho).

## Critérios de aceite
F-02, F-03, F-04 (básico), F-10 (básico), F-11 (importação), F-21; teste dourado 1 e 8 de `10-testes-e-qualidade.md`; abrir com 20 mil transações em < 1s.

## Entrega esperada ao final
1. Código completo no repositório, com commits convencionais.
2. `pnpm lint && pnpm typecheck && pnpm test` verdes (mostre a saída resumida).
3. Checklist dos critérios de aceite desta fase (✔/✘ com observação).
4. `docs/DECISOES.md` atualizado com suposições e divergências.
5. Instruções curtas: como rodar, como testar no iPhone/iPad.
