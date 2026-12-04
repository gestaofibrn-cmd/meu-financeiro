# 7. Telas e UX

## Navegação
- **iPhone:** tab bar inferior (Início, Transações, Orçamento, Contas, Mais). Botão “+” flutuante para lançar transação.
- **iPad:** sidebar fixa à esquerda + área de conteúdo em duas colunas (lista/detalhe); suporta retrato e paisagem e Split View.
- Gestos: puxar para sincronizar na tela inicial; deslizar na linha da transação para categorizar/ignorar.

## Telas
1. **Início (Dashboard):** saldo total, “posso gastar hoje” (orçamento/dia), resultado do mês, rosca de categorias, barras 6 meses, próximos vencimentos, alertas (conexão/consentimento), maiores despesas.
2. **Transações:** busca, chips de filtro, agrupamento por dia com total do dia, itens com ícone da categoria, pendentes em destaque suave, seleção múltipla.
3. **Detalhe da transação:** valores, conta, categoria (com “aplicar a similares”), tags, notas, split, anexos, transferência (parear/desparear), dedutível, dados Pix.
4. **Orçamento:** mês, total geral, lista de categorias com barras, editar limite, copiar mês, modo envelopes.
5. **Contas:** lista agrupada (correntes, cartões, investimentos, manuais), saldos, status da conexão; detalhe da conta com extrato e gráfico de saldo.
6. **Cartões:** carrossel de cartões, fatura atual/próximas, parcelas futuras, limite usado, comparação com fatura anterior.
7. **Recorrências e contas a pagar:** calendário + lista; assinaturas com total mensal/anual; marcar pago.
8. **Fluxo de caixa:** gráfico de saldo projetado 30/60/90 dias, eventos previstos, menor saldo.
9. **Metas:** cards com progresso, aporte sugerido, projeção.
10. **Patrimônio:** número principal, composição, evolução, bens manuais.
11. **Investimentos:** posições, alocação (rosca), vencimentos, rentabilidade.
12. **Dívidas:** lista, simulador de quitação.
13. **Relatórios:** seletor de relatório, filtros, exportar.
14. **Insights/Alertas:** lista com “por quê?” e silenciar.
15. **IR (apoio):** resumo anual, dedutíveis, anexos, exportar.
16. **Planejamento:** simuladores.
17. **Configurações:** conexão Pluggy, categorias e regras, mês financeiro, tema, privacidade/bloqueio, backup/restaurar, diagnóstico, limpar dados, sobre.
18. **Onboarding:** 5 passos (instalar, proxy, primeira sync, revisar categorias, orçamento).

## Componentes base
`MoneyText` (cor/sinal/ocultar), `CategoryBadge`, `AccountChip`, `ProgressBar`, `EmptyState`, `ErrorState`, `Skeleton`, `ConfirmSheet`, `BottomSheet`, `MonthPicker`, `Donut`, `BarsChart`, `LineChart`, `FilterBar`, `SwipeRow`.

## Estados obrigatórios em toda tela
Carregando (skeleton), vazio (com ação sugerida), erro (com tentar novamente), offline (faixa discreta), dados desatualizados (“atualizado há 2 dias”).

## Design
- Sistema próprio com tokens (cores, raio, espaçamento, tipografia do sistema `-apple-system`).
- Verde = entrada, vermelho = saída, âmbar = atenção; nunca depender só de cor (ícone/sinal +/−).
- Números tabulares (`font-variant-numeric: tabular-nums`).
- Modo privacidade: valores viram `•••••` com um toque para revelar.
- Ícone do app 180/192/512 px, `apple-touch-icon`, tela de abertura, `theme-color`.
