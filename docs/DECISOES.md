# Decisões do projeto

## 2026-12-03 — Fundação

- Reinício a partir da Fase 0, conforme o plano do pacote de planejamento.
- Mantido o monorepo `apps/web`, `apps/proxy`, `packages/shared`.
- Valores financeiros serão representados em centavos inteiros; regras de negócio pertencem a `packages/shared`.
- A Fase 0 não conecta bancos nem envia dados financeiros. A conexão MeuPluggy fica para a Fase 2.
- O protótipo fornecido orienta o escopo e a identidade do produto; a interface inicial usa tokens próprios e layout responsivo.
- O Tailwind CSS 4 é integrado pelo plugin oficial do Vite; os tokens de interface são definidos em CSS para servir também aos componentes que não usem utilitários.
- O Worker permanece sem persistência. A rota de saúde é o único endpoint inicial; endpoints Pluggy serão implementados após conferência da documentação vigente.
- A documentação atual do [Chrome](https://developer.chrome.com/docs/lighthouse/pwa/pwa-each-page-has-url/) informa que os testes PWA do Lighthouse foram descontinuados. A aceitação offline passa a ser verificada em Chromium e WebKit; a instalação no Safari do iPhone permanece uma checagem manual.
- A Fase 1 usa `@tanstack/react-virtual` para manter a lista de transações rápida com milhares de registros; os testes Dexie usam `fake-indexeddb` para validar o armazenamento sem dados reais.

## 2026-12-03 — Núcleo local (Fase 1)

- Contas, categorias, lançamentos, configurações e importações ficam no IndexedDB via Dexie. O esquema inicial é a versão 1; não há migração de dados do protótipo visual da Fase 0.
- CSV usa assistente de mapeamento de colunas, datas em ISO ou padrão brasileiro e deduplicação por conta/data/valor/descrição. O JSON aceita array ou `{ results: [...] }` exportado da Pluggy. Nada é enviado à rede.
- As categorias importadas são associadas a nomes conhecidos quando possível; categoria não reconhecida fica sem categoria para revisão manual.
- A demonstração cria lançamentos fictícios identificados visualmente. Nesta fase, recursos futuros (orçamentos, metas, recorrências e conexão bancária) aparecem como áreas planejadas, sem comportamento financeiro implementado.
- Para evitar misturar exemplos e dados reais, a importação fica bloqueada durante a demonstração. “Encerrar demonstração” remove somente lançamentos com identificador fictício e a conta de exemplo se estiver vazia; contas e lançamentos manuais permanecem.
- As telas de cada área são carregadas sob demanda para reduzir o carregamento inicial; a lista de transações usa virtualização.
- O dashboard inclui saldo, receitas, despesas, resultado mensal, gráficos, maiores despesas e privacidade visual. A privacidade oculta valores do dashboard, e não substitui bloqueio ou criptografia do aparelho.
- Decisão de escopo: não há autenticação, sincronização entre aparelhos, backup/restauração ou importação OFX nesta fase; essas capacidades ficam para fases posteriores.

## 2026-12-03 — Proxy e sincronização MeuPluggy (Fase 2)

- O Worker usa Hono e mantém Client Secret e API key da Pluggy no servidor. O navegador guarda somente URL do Worker e token do app no IndexedDB; em produção, o Worker libera CORS para a origem HTTPS exata configurada.
- O MeuPluggy permite até cinco itens pessoais e atualiza os dados automaticamente. Guardamos IDs dos itens configurados no Worker; a tela de Conexões mostra estado, última atualização e vencimento do consentimento.
- A API key tem validade documentada de duas horas; o proxy reutiliza em memória por 118 minutos e tenta autenticar novamente uma vez quando recebe 401.
- A sincronização usa `/v2/transactions` com cursor `next`, `dateFrom` e sobreposição de sete dias; a primeira consulta busca até 200 dias. A rota antiga paginada está depreciada e tem remoção anunciada em 31/12/2026. `/loans` recebe `itemId`; contas, investimentos e faturas seguem paginação documentada.
- Valores de transação são normalizados por `type`: `DEBIT` é negativo e `CREDIT` positivo, em centavos inteiros. A sincronização atualiza saldos de contas Pluggy a partir do saldo remoto, sem aplicar de novo os lançamentos no saldo.
- O proxy envia ao navegador somente os campos usados pelo app e mascara número de conta com os quatro últimos dígitos. Esta versão aceita apenas contas em BRL; outras moedas geram aviso e são ignoradas para evitar conversão implícita.
- O upsert usa `pluggy:<transactionId>` e fingerprint estável para reautorização com IDs novos; preserva campos editados pelo usuário. Contas são conciliadas por tipo, subtipo, nome e final mascarado do número.
- A sincronização automática acontece ao abrir o app quando a última consulta tem mais de seis horas. Falhas parciais ficam no histórico; dados antigos não são removidos por falha remota.
- A demonstração precisa ser encerrada antes de sincronizar dados reais para evitar mistura de lançamentos fictícios e pessoais. Testes usam MSW e IndexedDB falso, sem credenciais ou dados bancários reais.
- Não há sincronização entre aparelhos nesta fase. A URL do proxy e o token precisam ser configurados em cada aparelho; os dados continuam locais.
- O postinstall do MSW fica explicitamente bloqueado em `pnpm-workspace.yaml`: os testes usam `msw/node` e não configuram `workerDirectory`, então não precisam copiar o service worker para o navegador.

## 2026-12-04 — Publicação web no GitHub Pages

- O app é publicado como site de projeto em `/meu-financeiro/`. O modo `pages` define base, escopo e caminhos da PWA para esse subdiretório; desenvolvimento e testes locais continuam usando `/`.
- O workflow publica somente após CI verde no push à `main`, com permissões de Pages isoladas nos jobs de publicação. O conteúdo é público e não inclui dados financeiros locais ou credenciais do proxy.

## 2026-12-04 — Sincronização em nuvem

- O Supabase existente `Meu Financeiro` em `us-east-1` é o armazenamento central. `finance_snapshots` contém um JSON por usuário; RLS limita todas as operações a `auth.uid() = user_id` e a publicação Realtime propaga alterações.
- O acesso usa link de e-mail e fluxo implicit para que o retorno funcione mesmo quando iPhone/iPad abre o link em outra aba. O token chega no fragmento da URL (não é enviado ao servidor do GitHub Pages) e a sessão fica no armazenamento de sessão, não persiste após fechar a aba. Registros financeiros usam IndexedDB em memória e são enviados ao Supabase após cada alteração. Sem internet, o app não promete gravação offline.
- No primeiro acesso, o app oferece copiar os dados do antigo IndexedDB para a nuvem; a cópia antiga não é removida automaticamente. A exclusão exige ação explícita depois da conferência da migração.
- A Pluggy continua no Worker. O proxy valida o JWT Supabase e deve limitar a consulta ao UUID do usuário dono; o segredo da Pluggy não sai do Worker. A antiga autorização por token compartilhado será retirada ao finalizar a configuração da produção.
- O publishable key do Supabase pode ser embutido no app; segredo de serviço nunca é enviado ao navegador. A tabela de snapshot não armazena `appToken`.

## 2026-12-06 — Operação online e retomada do proxy

- README e instruções de operação descrevem o fluxo atual: link de e-mail, snapshot Supabase sincronizado entre aparelhos e autorização do Worker pela sessão Supabase.
- Em produção, o Worker limita a consulta Pluggy ao UUID mostrado na tela **Conexões**. As credenciais Pluggy, `ITEM_IDS` e o UUID ficam como secrets do Worker; não é necessário configurar um token compartilhado nos aparelhos.
- A conferência do Cloudflare em 06/12/2026 confirmou que `financas-proxy` está ativo em produção, com 22 invocações e nenhum erro nas últimas 24 horas. Não foi necessário repetir o deploy. A autenticação Wrangler local e os secrets não estão disponíveis neste ambiente, então qualquer futura atualização deve usar o token limitado ao Worker existente.
- A configuração local usa o UUID autenticado em **Conexões → Identificação da conta**; não inferir nem copiar esse identificador de outro usuário.
