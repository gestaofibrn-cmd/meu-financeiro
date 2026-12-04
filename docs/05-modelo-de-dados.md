# 5. Modelo de dados (IndexedDB / Dexie)

Convenções: `id` = ULID/UUID local; `externalId` = `pluggy:<id>` ou `manual`; dinheiro em centavos (`*Cents`, inteiro); datas `YYYY-MM-DD`; timestamps ISO UTC. Campos `userEdited` guardam o que o usuário alterou para a sync não sobrescrever.

```ts
type Connection = { id; externalId; institutionName; logoUrl?; status; lastUpdatedAt?; consentExpiresAt?; lastSyncAt?; lastError? }

type Account = { id; externalId; connectionId?; kind:'checking'|'savings'|'credit_card'|'cash'|'investment'|'other';
  name; numberMasked?; balanceCents; currency:'BRL'; includeInNetWorth:boolean; archived:boolean; color?; icon?;
  card?: { limitCents; availableCents; closingDay; dueDay } }

type Category = { id; parentId?; name; kind:'expense'|'income'|'transfer'; color; icon; essential?:boolean; archived:boolean; pluggyIds?:string[] }

type Transaction = { id; externalId; accountId; date; purchaseDate?; amountCents /* assinado */; description; descriptionRaw?;
  merchant?; categoryId?; status:'posted'|'pending'; kind:'income'|'expense'|'transfer';
  transferPairId?; tags:string[]; notes?; ignored:boolean; fingerprint;
  installment?: { number; total; totalCents? }; statementId?; payment?: { payerName?; receiverName?; method? };
  splits?: { categoryId; amountCents; note? }[]; attachmentIds?:string[]; deductible?: 'saude'|'educacao'|'previdencia'|null;
  userEdited: Partial<Record<'categoryId'|'description'|'notes'|'tags'|'ignored'|'splits'|'date', true>>; createdAt; updatedAt }

type Rule = { id; priority; enabled; when:{ textContains?; regex?; minCents?; maxCents?; accountId?; kind? }; then:{ categoryId?; addTags?; rename?; ignore? } }

type Budget = { id; month:'YYYY-MM'; categoryId; limitCents; rollover:boolean }
type Recurring = { id; name; kind:'expense'|'income'; amountCents; toleranceCents; frequency:'monthly'|'weekly'|'yearly'; dayOfMonth?; nextDate; categoryId; accountId?; source:'auto'|'manual'; active; lastPaidDate?; matchMerchant? }
type Bill = { id; recurringId?; name; dueDate; amountCents; status:'open'|'paid'|'late'; paidTxId? }
type Statement = { id; accountId; closingDate; dueDate; totalCents; minimumCents?; status:'open'|'closed'|'paid'; projected:boolean }
type Goal = { id; name; targetCents; targetDate?; linkedAccountId?; startCents; archived }
type GoalContribution = { id; goalId; date; amountCents; txId? }
type Investment = { id; externalId; accountId?; name; class:'renda_fixa'|'acoes'|'fundos'|'fiis'|'previdencia'|'cripto'|'outro'; valueCents; investedCents?; quantity?; annualRatePct?; dueDate?; updatedAt }
type Debt = { id; externalId; name; balanceCents; installmentCents?; installmentsLeft?; monthlyRatePct?; dueDay?; source }
type ManualAsset = { id; name; kind:'imovel'|'veiculo'|'outro'|'passivo'; valueCents; updatedAt }
type NetWorthSnapshot = { date; assetsCents; liabilitiesCents; breakdown }
type Attachment = { id; txId; mime; blob }
type Alert = { id; type; severity; payload; createdAt; dismissedAt?; mutedUntil? }
type SyncLog = { id; startedAt; finishedAt; ok; counts; errors? }
type Settings = { key; value }  // tema, monthStartDay, privacyMode, lockMode, proxyUrl, lastBackupAt…
```

## Índices Dexie (mínimos)
- `transactions`: `id, externalId, accountId, date, [accountId+date], categoryId, [categoryId+date], status, fingerprint, transferPairId`
- `budgets`: `id, [month+categoryId]`
- `recurring`: `id, nextDate, active`
- `bills`: `id, dueDate, status`
- `statements`: `id, [accountId+closingDate]`
- `snapshots`: `date`

## Regras de integridade
- `Transaction.amountCents` ≠ 0; `splits` somam exatamente `amountCents`.
- Transferência: duas transações com o mesmo `transferPairId`, valores opostos, contas distintas.
- Excluir categoria exige reatribuição ou mesclagem.
- Segredos (`proxyUrl` e token) ficam em `Settings` criptografados quando o bloqueio está ativo.
- Migrações: cada versão tem função `up` testada com fixtures da versão anterior.
