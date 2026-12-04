# 2. Catálogo de funcionalidades

Prioridade: **P0** = v1 obrigatório · **P1** = v2 · **P2** = v3/opcional.

## F-01 Conexão Open Finance (MeuPluggy) · P0
- Configurar URL do proxy e token do app; testar conexão.
- Sincronizar sob demanda e automaticamente ao abrir (se última sync > 6h).
- Mostrar por conexão/banco: status, última atualização, `consentExpiresAt` com aviso 30/7/1 dia antes.
- Tratar `LOGIN_ERROR`/`USER_AUTHORIZATION_EXPIRED` com instruções de reautorização.
- **Aceite:** com o proxy configurado, uma sync traz contas e 200 dias de transações sem duplicar ao repetir; erro de rede mantém dados antigos e mostra aviso.

## F-02 Contas · P0
- Contas vindas da Pluggy (corrente, poupança, cartão) + contas manuais (dinheiro, carteira, outras).
- Saldo atual, tipo, instituição, cor/ícone, ocultar/arquivar, incluir ou não no patrimônio.
- Ajuste de saldo manual com lançamento de ajuste.
- **Aceite:** soma dos saldos no topo = soma das contas incluídas; conta arquivada some dos totais mas mantém histórico.

## F-03 Transações · P0
- Lista paginada/virtualizada, busca por texto/valor, filtros (período, conta, categoria, tag, tipo, status pendente/lançado, sem categoria).
- Detalhe e edição: categoria, descrição, data, notas, tags, anexo de foto/comprovante (local), marcar “não contar” (ignorar nos relatórios).
- Lançamento manual (receita, despesa, transferência), duplicar, excluir (manual) ou ocultar (sincronizada).
- Dividir transação em várias categorias (split).
- Edição em lote (categoria, tag, ignorar).
- Pendentes (PENDING) separados e substituídos quando virarem POSTED.
- Dados Pix/TED (pagador/recebedor) visíveis quando existirem.
- **Aceite:** editar uma transação sincronizada persiste após nova sync; split soma exatamente o valor original.

## F-04 Categorias, tags e regras · P0
- Categorias e subcategorias (árvore de 2 níveis), ícone e cor; conjunto padrão em pt-BR; criar/editar/mesclar.
- Mapa Pluggy→categoria própria (editável).
- Motor de regras: condição (descrição contém/regex, valor entre, conta, tipo) → ação (categoria, tag, renomear, ignorar). Ordem por prioridade.
- “Aplicar a similares” ao editar categoria (cria regra por comerciante normalizado).
- **Aceite:** corrigir “UBER *TRIP” para Transporte e aceitar “aplicar a similares” recategoriza passadas e futuras.

## F-05 Transferências entre contas próprias · P0
- Detecção automática de pares (saída numa conta, entrada em outra, mesmo valor, ±2 dias, descrições compatíveis); sugerir quando incerto, confirmar manualmente.
- Transferências não entram em receitas/despesas; pagamento de fatura de cartão é transferência.
- **Aceite:** transferir R$ 500 da conta A para B não altera receita/despesa do mês, só os saldos.

## F-06 Orçamento · P0
- Orçamento mensal por categoria (valor fixo), total geral, copiar do mês anterior.
- Modo opcional “envelopes” com rollover do saldo não gasto.
- Barras de progresso, estados (ok, 80%, estourou), “quanto posso gastar por dia”.
- Orçamento para receitas esperadas.
- **Aceite:** gasto da categoria = soma das despesas não ignoradas do mês (incl. parcelas do cartão pela data da compra); alerta ao passar de 80% e 100%.

## F-07 Recorrências e contas a pagar · P0
- Detecção automática de recorrências (mesma descrição normalizada, valor ±10%, intervalo ~30d, ≥3 ocorrências) e cadastro manual (assinaturas, aluguel, salário).
- Calendário de vencimentos; status pago/pendente/atrasado; lembretes locais.
- Painel de assinaturas com total mensal/anual e “última cobrança”.
- **Aceite:** Netflix cobrada 4 meses seguidos aparece como assinatura de ~R$ 55,90/mês com próxima data estimada.

## F-08 Cartões de crédito e faturas · P0
- Por cartão: limite, disponível, fechamento, vencimento, fatura atual e futuras.
- Compras parceladas: parcela x/y, valor total, parcelas futuras projetadas nas faturas seguintes.
- Pagamento de fatura reconhecido como transferência (não despesa).
- Gasto por cartão/fatura e comparativo com a fatura anterior.
- **Aceite:** soma das compras de uma fatura = valor da fatura informado pela Pluggy (quando disponível); parcela 3/10 projeta 7 parcelas futuras.

## F-09 Fluxo de caixa e previsão · P0
- Entradas/saídas por dia/semana/mês, saldo projetado para 30/60/90 dias usando recorrências, contas a pagar, parcelas e faturas.
- Alerta de saldo projetado negativo e “menor saldo previsto”.
- **Aceite:** com saldo hoje X, salário dia 5 e aluguel dia 10, a projeção reflete os dois nas datas certas.

## F-10 Dashboard · P0
- Saldo total, resultado do mês, gastos por categoria (rosca), receitas × despesas (6–12 meses), orçamento, próximas contas, maiores despesas, alertas de conexão.
- Seletor de mês e comparação com mês anterior.
- Modo privacidade (ocultar valores).
- **Aceite:** abre em < 1s com 20 mil transações locais.

## F-11 Importação, exportação e backup · P0
- Importar CSV (mapeamento de colunas), OFX, JSON da Pluggy.
- Exportar CSV/JSON/PDF de relatórios; backup completo `.json` criptografado opcional; restaurar.
- **Aceite:** exportar e restaurar em outro aparelho reproduz exatamente os mesmos totais.

## F-12 Segurança e preferências · P0
- Bloqueio por biometria (passkey/WebAuthn) ou PIN ao abrir e após inatividade.
- Tema claro/escuro/auto, dia de início do mês financeiro, moeda BRL, formato de data.
- Limpar todos os dados locais.
- **Aceite:** sem desbloquear, nenhum valor é visível (inclusive no app switcher quando possível).

## F-13 Metas e reserva de emergência · P1
- Metas com valor, prazo, conta vinculada ou aportes manuais; progresso e projeção de data; sugestão de aporte mensal.
- Reserva de emergência = N meses × gasto médio essencial.
- **Aceite:** meta de R$ 12.000 em 12 meses mostra aporte de R$ 1.000/mês e atrasa/adianta conforme aportes reais.

## F-14 Patrimônio líquido · P1
- Ativos (contas, investimentos, bens manuais: imóvel, veículo) − passivos (cartão, empréstimos, financiamentos).
- Snapshot diário/semanal e gráfico de evolução.
- **Aceite:** patrimônio = ativos − passivos e o histórico não muda retroativamente ao editar transações antigas (usa snapshots).

## F-15 Investimentos · P1
- Importar da Pluggy (renda fixa, fundos, ações, previdência, etc. conforme disponível); posições, valor, rentabilidade, alocação por classe, vencimentos.
- Lançamento manual de ativos não cobertos; proventos recebidos como receita categorizada.
- **Aceite:** total investido = soma das posições; alocação soma 100%.

## F-16 Dívidas e financiamentos · P1
- Empréstimos da Pluggy e manuais: saldo devedor, parcelas, taxa, vencimento.
- Simulador de quitação antecipada e estratégias avalanche × bola de neve.
- **Aceite:** simulação mostra juros economizados e data de quitação em cada estratégia.

## F-17 Relatórios · P1
- Mensal, anual, por categoria/tag/conta/comerciante, comparativos período a período, “DRE pessoal” (receitas − despesas − investimentos = sobra), top comerciantes, sazonalidade.
- Filtros salvos; exportação.
- **Aceite:** totais do relatório = totais do dashboard para o mesmo filtro.

## F-18 Insights e alertas · P1
- Gasto atípico (> 2σ da média da categoria), assinatura nova/aumento de preço, cobrança duplicada, categoria perto do limite, saldo projetado negativo, fatura alta, consentimento a vencer, sync falhou há > 3 dias.
- Central de alertas com dispensar/silenciar; notificações locais ao abrir o app (push real só em v3).
- **Aceite:** cada alerta tem causa explicável (“por quê?”) e pode ser silenciado.

## F-19 Imposto de renda (apoio) · P1
- Marcar transações como dedutíveis (saúde, educação, previdência PGBL) com comprovante local.
- Resumo anual: rendimentos, despesas dedutíveis, bens e direitos (posições em 31/12), dívidas.
- Exportar pacote anual (CSV + PDF). Aviso: apoio informativo, não substitui contador.
- **Aceite:** relatório anual lista por categoria dedutível com totais e anexos.

## F-20 Planejamento e simuladores · P1
- Juros compostos, independência financeira (FIRE), aposentadoria, comparação de financiamento × à vista, custo efetivo do parcelamento.
- **Aceite:** resultados reproduzíveis por fórmula documentada nos testes.

## F-21 Onboarding e ajuda · P0
- Passo a passo: instalar na Tela de Início, configurar proxy, primeira sync, revisar categorias, definir orçamento.
- Dados de demonstração opcionais com marca visível.

## F-22 Multi-perfil / casal · P2
- Perfis separados e visão consolidada opcional; contas compartilhadas; divisão de despesas.

## F-23 Câmbio e múltiplas moedas · P2
## F-24 Assistente de IA (perguntas em linguagem natural sobre os próprios dados, processado localmente ou com consentimento explícito) · P2
## F-25 Backup em nuvem criptografado (E2E) e sync entre aparelhos · P2
## F-26 Notificações push (Web Push) · P2
