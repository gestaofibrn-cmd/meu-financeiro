# 1. Visão e escopo

## Objetivo
Um único lugar para ver, entender e planejar todo o dinheiro da pessoa: contas, cartões, investimentos, dívidas, orçamento e metas, com dados dos bancos puxados automaticamente via Open Finance (MeuPluggy) e a opção de registrar manualmente o que o Open Finance não cobre.

## Usuário
Pessoa física, uso individual (v1). Português do Brasil. Usa principalmente iPhone, às vezes iPad. Quer clareza, não contabilidade.

## Princípios
1. **Local-first e privado:** os dados financeiros vivem no aparelho; o proxy não armazena nada.
2. **Confiável:** números batem com o banco; transferências entre contas próprias não inflam receitas/despesas; cartão não é contado duas vezes.
3. **Automático, mas corrigível:** categorização e detecções automáticas, sempre com edição manual e regra “aprender com minha correção”.
4. **Rápido e simples no iPhone:** as 3 perguntas principais respondidas na primeira tela: “quanto posso gastar?”, “para onde foi meu dinheiro?”, “o que vence?”.
5. **Honesto sobre limites:** mostrar quando o dado foi atualizado e quando o consentimento vai vencer.

## Escopo por versão
- **v1 (MVP utilizável):** F-01 a F-12 (ver `02-funcionalidades.md`): conexão Pluggy, contas, transações, categorias e regras, transferências, orçamento, recorrências/contas a pagar, cartão e faturas, fluxo de caixa, dashboard, backup/exportação, bloqueio por biometria.
- **v2:** metas, patrimônio, investimentos, dívidas, relatórios avançados, insights, alertas, imposto de renda, planejamento (simuladores).
- **v3 (opcional):** multi-perfil/casal, câmbio, assistente de IA, backup em nuvem criptografado, notificações push.

## Fora do escopo (não fazer)
- Movimentar dinheiro, iniciar Pix/pagamentos (somente leitura).
- Uso comercial ou de terceiros (MeuPluggy é só uso pessoal, até 5 conexões).
- App nativo iOS/App Store.
- Contabilidade empresarial, emissão de nota fiscal.
- Qualquer recomendação de investimento personalizada (apenas métricas e simuladores informativos).

## Restrições conhecidas
- MeuPluggy: até 5 conexões, atualização a cada 24h pelo lado da Pluggy, sem atualização manual via API, consentimento da aplicação dura 1 ano.
- PWA no iOS: sem sync em segundo plano confiável; push só com o app instalado na Tela de Início (verificar suporte atual); o armazenamento pode ser limpo pelo sistema em situações extremas, daí a exportação/backup ser requisito.
