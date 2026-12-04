# 10. Testes e qualidade

## Pirâmide
- **Unidade (Vitest):** 100% das regras de `packages/shared` (money, categorização, transferências, recorrências, cartão/parcelas, orçamento, projeção, patrimônio, simuladores). Cobertura mínima 90% no pacote.
- **Integração:** Dexie com `fake-indexeddb`; motor de sync contra fixtures; migrações de schema.
- **Proxy:** testes com `msw` simulando a Pluggy (auth, paginação, 401 com renovação, falha parcial, item expirado).
- **E2E (Playwright, WebKit):** viewport iPhone 390×844 e iPad 1180×820. Fluxos: onboarding, sync com proxy mockado, editar categoria + aplicar a similares, orçamento estourando, transferência pareada, parcelas em faturas futuras, backup/restore, bloqueio.
- **Acessibilidade:** axe automatizado + roteiro manual com VoiceOver.
- **Desempenho:** 20 mil transações; abrir < 1s; rolagem fluida; bundle inicial < 250 KB gz.

## Casos de teste essenciais (dourados)
1. Salário R$ 8.500 + aluguel R$ 2.200 + mercado R$ 1.200 → resultado do mês R$ 5.100.
2. Transferência de R$ 500 entre contas não altera receita/despesa.
3. Compra parcelada 3/10 de R$ 100 → 7 parcelas projetadas nas próximas faturas; ao chegar a 4/10 real, a projeção correspondente é substituída.
4. Pagamento de fatura de R$ 3.000 reduz saldo da conta, zera fatura e **não** é despesa.
5. Sync duas vezes seguidas → zero duplicatas; PENDING vira POSTED sem duplicar.
6. Editar categoria localmente e sincronizar → categoria preservada.
7. Reautorização com ids novos → `fingerprint` evita duplicar.
8. Split 100,00 em 3 partes → 33,34 / 33,33 / 33,33.
9. Netflix mensal ×4 → recorrência detectada; aumento de 10% gera alerta.
10. Consentimento vencendo em 20 dias → alerta de 30 dias visível; vencido → instruções de renovação.

## Dados de teste
`packages/shared/fixtures/`: contas (corrente, poupança, cartão), 12 meses de transações fictícias (inclui Pix, estornos, pendentes, parcelas, transferências, faturas), respostas do proxy e casos de erro. **Nunca** usar dados reais no repositório.

## Qualidade
Conventional Commits, PRs pequenos, lint sem warnings, `pnpm audit` na CI, revisão de `docs/DECISOES.md` a cada fase.
