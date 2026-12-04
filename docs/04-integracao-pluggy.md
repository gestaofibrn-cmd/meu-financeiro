# 4. Integração MeuPluggy (Open Finance)

> Referências oficiais: [guia MeuPluggy](https://v2.docs.pluggy.ai/en/docs/guides/meu-pluggy-personal-use), [autenticação](https://v2.docs.pluggy.ai/en/reference/authentication), [transações por cursor](https://v2.docs.pluggy.ai/en/reference/transaction/transactions-list-by-cursor).

## Fatos confirmados na documentação
- MeuPluggy é gratuito, sem due diligence, **somente uso pessoal, até 5 conexões**, sem uso comercial.
- Bancos são autorizados em meu.pluggy.ai (um por um). Depois, no Pluggy Dashboard, em *Applications → sua app → Demo → Connect Account*, escolhe-se o conector **MeuPluggy** (não o banco, não Sandbox).
- Cada banco conectado no Meu Pluggy vira um **item** na aplicação. Os itens refletem as atualizações automaticamente (o Meu Pluggy atualiza a cada 24h); **não podem ser atualizados manualmente** e enviam webhooks como qualquer item.
- `GET /v2/items` **não** está disponível para contas Meu Pluggy: guardar os `itemId`s. `GET /items/{id}` retorna `consentExpiresAt`.
- A autorização da aplicação dura **1 ano**. Ao vencer: leituras vêm vazias, a próxima atualização falha e o item vai a `LOGIN_ERROR` com código `USER_AUTHORIZATION_EXPIRED` (webhook `item/error`). Renovar repetindo o login do MeuPluggy no Demo. Depois de renovar, **conferir qual item contém os dados** (o id pode mudar) e reconciliar transações pelos ids delas.
- Autenticação: `POST https://api.pluggy.ai/auth` com `{clientId, clientSecret}` → `{apiKey}`; usar header `X-API-KEY`. A API key expira em duas horas; o proxy a descarta um pouco antes e tenta renovar uma vez após HTTP 401. O Client Secret e a API key ficam somente no Worker.
- Endpoints de leitura: `/items/{id}`, `/accounts?itemId=`, `/v2/transactions?accountId=&dateFrom=`, `/investments?itemId=`, `/loans?itemId=` e `/bills?accountId=` para cartão.
- Transações: seguir o cursor `next` até `null`. A rota paginada antiga `/transactions` está depreciada e tem remoção anunciada para 31/12/2026. `dateFrom` não pode ser combinado com `createdAtFrom`; esta versão usa `dateFrom` e refaz os últimos sete dias.
- SDKs oficiais (Node, Python…) e servidor MCP da doc em `https://mcp.pluggy.ai/mcp`; OpenAPI em `/openapi/pluggy-api.json`.

## Contrato do proxy (apps/proxy)
Todas as rotas exigem `Authorization: Bearer <APP_TOKEN>` e respondem JSON com CORS restrito a `ALLOWED_ORIGIN`.

| Rota | Função |
|---|---|
| `GET /v1/health` | `{ok:true}` (sem dados) |
| `GET /v1/items` | Para cada `ITEM_IDS`: `{id, status, executionStatus, connector:{name,imageUrl}, lastUpdatedAt, consentExpiresAt, error?}` via `GET /items/{id}` |
| `GET /v1/sync?since=YYYY-MM-DD` | Pacote completo: `{fetchedAt, items[], accounts[], transactions[], investments[], loans[], creditBills[]}`; `since` padrão = hoje−200d no primeiro sync |
| `POST /v1/webhook` (opcional, v3) | Recebe webhooks da Pluggy para push |

Regras do proxy:
- `ITEM_IDS` = lista separada por vírgula (até 5), segredos do Worker: `CLIENT_ID`, `CLIENT_SECRET`, `ITEM_IDS`, `APP_TOKEN`; `ALLOWED_ORIGIN` é a origem web permitida.
- Contas, investimentos e faturas usam `page`, `pageSize` até 500 e `totalPages`. A listagem de empréstimos usa somente `itemId` como filtro documentado.
- Isolar falhas por item/endpoint: retornar `errors[]` por parte em vez de falhar tudo.
- Timeouts e limite de concorrência (máx. 3 chamadas paralelas); resposta nunca contém segredos.
- Rate limit simples por IP/token (ex.: 30 req/min).
- Comparação do token em tempo constante.

## Entidades da Pluggy usadas e mapeamento **(verificar nomes exatos)**
| Pluggy | Campo(s) relevantes | Destino local |
|---|---|---|
| Item | `id`, `status`, `executionStatus`, `connector`, `lastUpdatedAt`, `consentExpiresAt`, `error` | `connections` |
| Account | `id`, `type` (BANK/CREDIT), `subtype` (CHECKING_ACCOUNT, SAVINGS_ACCOUNT, CREDIT_CARD), `name`, `number`, `balance`, `currencyCode` | `accounts`; guarda somente os quatro últimos dígitos do número e reconcilia por tipo, subtipo, nome e final da conta |
| Transaction | `id`, `date`, `description`, `descriptionRaw`, `amount`, `type` (DEBIT/CREDIT), `status` (POSTED/PENDING), `merchant` | `transactions`; campos avançados de cartão, pagamento e investimento ficam para fase posterior |
| Investment | tipo, nome, saldo/valor, quantidade, taxa, vencimento, status | `investments` |
| Loan | contrato, saldo devedor, parcelas, taxa, vencimento | `debts` |
| Credit card bill | vencimento, fechamento, total, mínimo, itens | `statements` |

### Normalização de valores
- **Não confiar no sinal de `amount`.** Usar `type`: `CREDIT` → `+abs`, `DEBIT` → `−abs`. Em cartão de crédito, compras são `DEBIT` do ponto de vista da pessoa (aumenta dívida). A regra é coberta por fixture; validação com dados reais permanece manual.
- `amountCents = Math.round(abs(amount) * 100) * sinal`.
- Data da transação = `date` (data do lançamento); para cartão, guardar também `purchaseDate` (data da compra) e usá-la nos relatórios.
- `descriptionRaw` é preservada; `description` normalizada para exibição; comerciante normalizado = uppercase sem acentos/números de loja/prefixos (`PIX`, `COMPRA`, `*`).

## Motor de sincronização (apps/web/src/sync)
1. `GET /v1/sync?since=<data do último sync − 7 dias>` (primeira sincronização busca 200 dias; sincronização automática ocorre após seis horas).
2. Upsert por `externalId` (`pluggy:<id>`); se a reautorização mudar os IDs, conciliar pelo fingerprint da conta local, data, valor assinado e descrição original. Preservar categoria, descrição, data, notas, tags, ignorar e rateio que o usuário editou.
3. Atualizar PENDING para POSTED no mesmo lançamento quando o ID e os dados permanecerem estáveis; não excluir histórico automaticamente.
4. Gravar `syncLogs` com início, fim, contagens e falhas parciais. Saldo das contas conectadas vem do saldo informado pelo banco e não é ajustado de novo pelos lançamentos sincronizados.
5. Manter dados antigos se rede ou proxy falhar; mostrar última atualização e estado individual dos itens.
6. Se `consentExpiresAt` estiver a 30, 7 ou 1 dia de vencer (ou já venceu), exibir aviso e instruções de renovação.

## Checklist de renovação anual (exibir no app)
1. Abrir Pluggy Dashboard → Applications → sua app → Demo → Connect Account → MeuPluggy → login.
2. Copiar o novo `itemId` se mudou e atualizar `ITEM_IDS` do Worker (`wrangler secret put ITEM_IDS`).
3. Sincronizar; conferir que os totais continuam batendo.

## Ambiente de testes
- Usar MSW e respostas simuladas em desenvolvimento; nunca dados reais em testes automatizados.
- Fixtures JSON em `packages/shared/fixtures/` com respostas simuladas (contas, cartão com parcelas, pendentes, transferências, Pix).
