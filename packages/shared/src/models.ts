export type AccountKind =
  | 'checking'
  | 'savings'
  | 'credit_card'
  | 'cash'
  | 'investment'
  | 'other';

export type CategoryKind = 'expense' | 'income' | 'transfer';
export type TransactionKind = CategoryKind;
export type TransactionStatus = 'posted' | 'pending';

export interface Account {
  id: string;
  externalId: string;
  connectionId?: string;
  providerFingerprint?: string;
  kind: AccountKind;
  name: string;
  numberMasked?: string;
  balanceCents: number;
  currency: 'BRL';
  includeInNetWorth: boolean;
  archived: boolean;
  color?: string;
  icon?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Connection {
  id: string;
  institutionName: string;
  logoUrl?: string;
  status: string;
  executionStatus?: string;
  lastUpdatedAt?: string | null;
  consentExpiresAt?: string | null;
  error?: { code?: string; message?: string } | null;
  updatedAt: string;
}

export interface SyncLog {
  id: string;
  startedAt: string;
  finishedAt: string;
  added: number;
  updated: number;
  errors: Array<{ itemId: string; resource: string; code: string }>;
}

export interface Category {
  id: string;
  parentId?: string;
  name: string;
  kind: CategoryKind;
  color: string;
  icon: string;
  essential?: boolean;
  archived: boolean;
  pluggyIds?: string[];
}

export interface TransactionSplit {
  categoryId: string;
  amountCents: number;
  note?: string;
}

export interface Transaction {
  id: string;
  externalId: string;
  accountId: string;
  date: string;
  purchaseDate?: string;
  amountCents: number;
  description: string;
  descriptionRaw?: string;
  merchant?: string;
  categoryId?: string;
  status: TransactionStatus;
  kind: TransactionKind;
  transferPairId?: string;
  tags: string[];
  notes?: string;
  ignored: boolean;
  fingerprint: string;
  installment?: { number: number; total: number; totalCents?: number };
  statementId?: string;
  payment?: { payerName?: string; receiverName?: string; method?: string };
  splits?: TransactionSplit[];
  attachmentIds?: string[];
  deductible?: 'saude' | 'educacao' | 'previdencia' | null;
  userEdited: Partial<
    Record<'categoryId' | 'description' | 'notes' | 'tags' | 'ignored' | 'splits' | 'date', true>
  >;
  createdAt: string;
  updatedAt: string;
}

export interface Setting {
  key: string;
  value: unknown;
}
