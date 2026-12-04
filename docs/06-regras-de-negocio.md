# 6. Regras de negócio (implementar em packages/shared, funções puras + testes)

## 6.1 Classificação do tipo de transação
- `income`: crédito em conta que não é transferência própria nem estorno de despesa.
- `expense`: débito que não é transferência própria nem pagamento de fatura.
- `transfer`: movimento entre contas próprias, pagamento de fatura, aplicação/resgate de investimento próprio.
- Estorno/reembolso: crédito com descrição `ESTORNO|REEMBOLSO|DEVOLUÇÃO` ligado a despesa anterior no mesmo comerciante ≤ 60 dias → abate a despesa da categoria (não é receita).
- Totais de receita/despesa **excluem** `transfer` e `ignored`.

## 6.2 Categorização (ordem de precedência)
1. Edição manual do usuário (`userEdited.categoryId`).
2. Regras do usuário por prioridade.
3. Regras aprendidas por comerciante normalizado (“aplicar a similares”).
4. Mapeamento da categoria da Pluggy → categoria própria.
5. Palavras-chave padrão (lista pt-BR: “IFOOD”, “UBER”, “NETFLIX”, “DROGASIL”, “ENEL”…).
6. “Sem categoria”.
Normalização de comerciante: maiúsculas, sem acentos, remove prefixos (`PIX`, `COMPRA`, `PAG*`, `MP*`, `IFD*` mantendo marca), números de loja/cidade, espaços múltiplos.

## 6.3 Detecção de transferências
Candidato: duas transações em contas diferentes, valores com sinais opostos e mesmo módulo, datas com diferença ≤ 2 dias, ambas não pareadas. Pontuação: valor igual (obrigatório), data (mesmo dia +3, ±1 +2, ±2 +1), descrição contém nome do titular/banco/“TRANSF” (+2), mesma pessoa em `paymentData` (+2). Pontuação ≥ 5 → pareia automático; 3–4 → sugere; < 3 → ignora. Pagamento de fatura: débito em conta com descrição de fatura/cartão e crédito de mesmo valor na conta do cartão → transferência.

## 6.4 Recorrências
Agrupar despesas/receitas por comerciante normalizado. Considerar recorrente se ≥ 3 ocorrências, intervalos medianos entre 27–33 dias (mensal), 6–8 (semanal) ou 360–370 (anual), com valor dentro de ±10% (ou ±R$ 5). Próxima data = última + intervalo mediano, ajustada ao dia do mês mais frequente. Marcar “aumento de preço” quando a última ocorrência > anterior em ≥ 5%. Ao não ocorrer em 10 dias após a data esperada → “atrasada/possível cancelamento”.

## 6.5 Cartão de crédito
- Fatura de uma compra: se `purchaseDate` ≤ dia de fechamento do ciclo → fatura que fecha naquele ciclo; senão a próxima. Ciclo = (fechamento anterior, fechamento atual].
- Parcelas: ao ver parcela `n/total`, projetar `n+1..total` nas faturas seguintes com o mesmo valor e comerciante; remover projeções quando a real chegar (`projected=true` → substituída).
- Despesa de cartão conta na **data da compra** nos relatórios e orçamento; na **data de vencimento** no fluxo de caixa (saída da conta).
- Limite usado = limite − disponível; alerta > 80%.
- Pagamento de fatura nunca é despesa.

## 6.6 Orçamento
- Gasto da categoria no mês = Σ despesas (não transfer, não ignored) − estornos, considerando splits.
- Restante = limite − gasto (+ rollover se ativo). Por dia = restante / dias restantes (mín. 0).
- Estados: <80% ok, 80–100% atenção, >100% estourou.
- Mês financeiro configurável (`monthStartDay`).
- Copiar orçamento: mês anterior ou média dos últimos 3 meses (arredondada a R$ 10).

## 6.7 Fluxo de caixa e projeção
Saldo projetado(d) = saldo atual das contas correntes/poupança incluídas + Σ entradas previstas(≤ d) − Σ saídas previstas(≤ d), onde previstos = recorrências ativas, contas a pagar abertas, faturas (na data de vencimento) e parcelas futuras. Não duplicar: item previsto some quando o real correspondente aparece. Produzir `menorSaldoPrevisto` e data; alerta se < 0 ou < colchão configurado.

## 6.8 Metas
`aporteMensalNecessario = (alvo − atual) / mesesRestantes` (≥ 0). Data projetada = hoje + (alvo − atual) / mediaAporte(3 meses). Reserva de emergência = N × média dos gastos essenciais dos últimos 3 meses.

## 6.9 Patrimônio
Ativos = contas incluídas (saldo > 0) + investimentos + bens manuais. Passivos = faturas em aberto + dívidas + saldos negativos. Snapshot salvo ao abrir o app no máximo 1×/dia (e após cada sync). Gráfico usa snapshots, nunca recalcula o passado.

## 6.10 Dívidas
Avalanche: pagar mínimos e direcionar excedente à maior taxa. Bola de neve: ao menor saldo. Simular mês a mês com juros compostos mensais; retornar data de quitação, juros totais e economia entre estratégias.

## 6.11 Insights
- Gasto atípico: gasto da categoria no mês > média 6m + 2σ (mín. 4 meses de histórico e valor ≥ R$ 50).
- Duplicidade: mesmo comerciante, mesmo valor, ≤ 2 dias, ambas posted, sem recorrência.
- Tudo com campo `explanation` legível.

## 6.12 Simuladores
Juros compostos: `VF = VP·(1+i)^n + PMT·((1+i)^n − 1)/i`. FIRE: patrimônio alvo = gasto anual / taxa de retirada (padrão 4%). Custo efetivo de parcelamento: taxa `i` que iguala `preçoÀVista = Σ parcela/(1+i)^k`. Cada fórmula com teste de valor conhecido.

## 6.13 Arredondamento
Divisões em centavos usam “maior resto” para somar exatamente o total (splits, rateios).
