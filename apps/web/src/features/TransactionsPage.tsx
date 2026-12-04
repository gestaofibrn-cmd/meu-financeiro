import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { allocateCents, formatMoneyCents, parseLocalizedCents, type Account, type Category, type Transaction, type TransactionSplit } from '@financas/shared';
import type { TransactionInput } from '../db/transactions';

interface TransactionsPageProps {
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  onCreate: (input: TransactionInput) => Promise<void>;
  onUpdate: (id: string, changes: Partial<TransactionInput>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onBulkEdit: (ids: string[], changes: Pick<Partial<TransactionInput>, 'categoryId' | 'ignored'>) => Promise<number>;
}

type SplitFormRow = TransactionSplit & { amountText: string };

export function TransactionsPage({ accounts, categories, transactions, onCreate, onUpdate, onDelete, onBulkEdit }: TransactionsPageProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [query, setQuery] = useState('');
  const [accountFilter, setAccountFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [kindFilter, setKindFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkCategory, setBulkCategory] = useState('');
  const [notice, setNotice] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const visibleAccounts = accounts.filter((account) => !account.archived);
  const availableCategories = categories.filter((category) => !category.archived);
  const categoryById = useMemo(() => new Map(categories.map((category) => [category.id, category])), [categories]);
  const accountById = useMemo(() => new Map(accounts.map((account) => [account.id, account])), [accounts]);
  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('pt-BR');
    return transactions.filter((transaction) => {
      const matchesSearch = !normalizedQuery ||
        transaction.description.toLocaleLowerCase('pt-BR').includes(normalizedQuery) ||
        transaction.notes?.toLocaleLowerCase('pt-BR').includes(normalizedQuery) ||
        transaction.tags.some((tag) => tag.toLocaleLowerCase('pt-BR').includes(normalizedQuery)) ||
        formatMoneyCents(transaction.amountCents).toLocaleLowerCase('pt-BR').includes(normalizedQuery);
      return matchesSearch &&
        (!accountFilter || transaction.accountId === accountFilter) &&
        (!categoryFilter || transaction.categoryId === categoryFilter || transaction.splits?.some((split) => split.categoryId === categoryFilter)) &&
        (!kindFilter || transaction.kind === kindFilter) &&
        (!statusFilter || (statusFilter === 'uncategorized'
          ? !transaction.categoryId
          : transaction.status === statusFilter));
    });
  }, [transactions, query, accountFilter, categoryFilter, kindFilter, statusFilter]);
  const virtualizer = useVirtualizer({
    count: filtered.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 68,
    overscan: 8,
  });

  function openNew(): void {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(transaction: Transaction): void {
    setEditing(transaction);
    setFormOpen(true);
  }

  async function save(input: TransactionInput): Promise<void> {
    if (editing) await onUpdate(editing.id, input);
    else await onCreate(input);
    setFormOpen(false);
  }

  async function applyBulkEdit(changes: Pick<Partial<TransactionInput>, 'categoryId' | 'ignored'>): Promise<void> {
    const count = await onBulkEdit(selected, changes);
    setNotice(`${count} ${count === 1 ? 'lançamento atualizado' : 'lançamentos atualizados'}.`);
    setSelected([]);
  }

  function toggleSelected(id: string): void {
    setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  return (
    <div className="feature-page transactions-page">
      <div className="feature-heading">
        <div><p className="eyebrow">HISTÓRICO LOCAL</p><h1>Transações</h1><p className="intro">Busque, filtre e organize suas entradas e saídas.</p></div>
        <button className="primary-button" onClick={openNew}>Novo lançamento <span>＋</span></button>
      </div>

      {notice && <div className="inline-notice" role="status">{notice}<button className="text-link" onClick={() => setNotice('')}>Fechar</button></div>}
      {formOpen && (
        <TransactionForm
          key={editing?.id ?? 'new-transaction'}
          accounts={visibleAccounts}
          categories={availableCategories}
          transaction={editing ?? undefined}
          onSave={save}
          onDelete={editing ? async () => { await onDelete(editing.id); setFormOpen(false); } : undefined}
          onCancel={() => setFormOpen(false)}
        />
      )}

      <section className="card transactions-card">
        <div className="filter-bar">
          <label className="search-field"><span aria-hidden="true">⌕</span><input aria-label="Buscar transações" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar descrição ou valor" /></label>
          <label className="sr-only" htmlFor="filter-account">Filtrar por conta</label>
          <select id="filter-account" value={accountFilter} onChange={(event) => setAccountFilter(event.target.value)}><option value="">Todas as contas</option>{visibleAccounts.map((account) => <option value={account.id} key={account.id}>{account.name}</option>)}</select>
          <label className="sr-only" htmlFor="filter-category">Filtrar por categoria</label>
          <select id="filter-category" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option value="">Todas as categorias</option>{availableCategories.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}</select>
          <label className="sr-only" htmlFor="filter-kind">Filtrar tipo</label>
          <select id="filter-kind" value={kindFilter} onChange={(event) => setKindFilter(event.target.value)}><option value="">Todos os tipos</option><option value="income">Receitas</option><option value="expense">Despesas</option><option value="transfer">Transferências</option></select>
          <label className="sr-only" htmlFor="filter-status">Filtrar situação</label>
          <select id="filter-status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">Todas as situações</option><option value="posted">Lançadas</option><option value="pending">Pendentes</option><option value="uncategorized">Sem categoria</option></select>
        </div>

        {selected.length > 0 && (
          <div className="bulk-toolbar">
            <span>{selected.length} selecionadas</span>
            <label className="sr-only" htmlFor="bulk-category">Nova categoria para as selecionadas</label>
            <select id="bulk-category" value={bulkCategory} onChange={(event) => setBulkCategory(event.target.value)}><option value="">Categoria…</option>{availableCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select>
            <button className="secondary-button" disabled={!bulkCategory} onClick={() => void applyBulkEdit({ categoryId: bulkCategory })}>Aplicar categoria</button>
            <button className="secondary-button" onClick={() => void applyBulkEdit({ ignored: true })}>Ignorar</button>
            <button className="text-link" onClick={() => setSelected([])}>Limpar seleção</button>
          </div>
        )}

        <div className="transaction-list-heading"><label><input type="checkbox" aria-label="Selecionar todos os resultados visíveis" checked={filtered.length > 0 && selected.length === filtered.length} onChange={(event) => setSelected(event.target.checked ? filtered.map((transaction) => transaction.id) : [])} /> Lançamento</label><span>Conta</span><span>Categoria</span><span>Valor</span></div>
        {filtered.length === 0 ? (
          <div className="empty-state"><span className="empty-state-icon">⇄</span><strong>{transactions.length ? 'Nenhum resultado encontrado' : 'Seus lançamentos aparecerão aqui'}</strong><p>{transactions.length ? 'Ajuste os filtros ou tente outra busca.' : 'Registre uma entrada ou saída para começar seu histórico.'}</p>{!transactions.length && <button className="text-link" onClick={openNew}>Criar um lançamento →</button>}</div>
        ) : (
          <div ref={scrollRef} className="virtual-list" role="list" aria-label="Lista de transações">
            <div className="virtual-list-spacer" style={{ height: virtualizer.getTotalSize() }}>
              {virtualizer.getVirtualItems().map((item) => {
                const transaction = filtered[item.index];
                const category = transaction.categoryId ? categoryById.get(transaction.categoryId) : undefined;
                const account = accountById.get(transaction.accountId);
                const firstOfDay = item.index === 0 || filtered[item.index - 1]?.date !== transaction.date;
                return (
                  <div
                    className={`transaction-row${transaction.ignored ? ' transaction-ignored' : ''}`}
                    key={transaction.id}
                    data-index={item.index}
                    ref={virtualizer.measureElement}
                    role="listitem"
                    style={{ transform: `translateY(${item.start}px)` }}
                  >
                    <label className="transaction-select"><input type="checkbox" aria-label={`Selecionar ${transaction.description}`} checked={selected.includes(transaction.id)} onChange={() => toggleSelected(transaction.id)} /></label>
                    <button className="transaction-main" onClick={() => openEdit(transaction)}>
                      <span className="transaction-day">{firstOfDay ? formatDate(transaction.date) : ''}</span>
                      <span className="transaction-icon" style={{ color: category?.color }}>{category?.icon ?? '•'}</span>
                      <span className="transaction-copy"><strong>{transaction.description}</strong><small>{transaction.status === 'pending' && <span className="pending-tag">Pendente</span>}{transaction.ignored && <span className="ignored-tag">Ignorada</span>}{transaction.tags.length > 0 && ` · ${transaction.tags.join(', ')}`}</small></span>
                    </button>
                    <span className="transaction-account">{account?.name ?? 'Conta removida'}</span>
                    <span className="transaction-category">{category?.name ?? 'Sem categoria'}</span>
                    <strong className={`transaction-amount ${transaction.amountCents >= 0 ? 'positive' : 'negative'}`}>{formatMoneyCents(transaction.amountCents)}</strong>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        <div className="list-footer">{filtered.length.toLocaleString('pt-BR')} {filtered.length === 1 ? 'lançamento' : 'lançamentos'}</div>
      </section>
    </div>
  );
}

interface TransactionFormProps {
  accounts: Account[];
  categories: Category[];
  transaction?: Transaction;
  onSave: (input: TransactionInput) => Promise<void>;
  onDelete?: () => Promise<void>;
  onCancel: () => void;
}

function TransactionForm({ accounts, categories, transaction, onSave, onDelete, onCancel }: TransactionFormProps) {
  const [accountId, setAccountId] = useState(transaction?.accountId ?? accounts[0]?.id ?? '');
  const [date, setDate] = useState(transaction?.date ?? localDate());
  const [kind, setKind] = useState<Transaction['kind']>(transaction?.kind ?? 'expense');
  const [amount, setAmount] = useState(transaction ? displayCents(Math.abs(transaction.amountCents)) : '');
  const [description, setDescription] = useState(transaction?.description ?? '');
  const [categoryId, setCategoryId] = useState(transaction?.categoryId ?? defaultCategory(categories, 'expense'));
  const [status, setStatus] = useState<Transaction['status']>(transaction?.status ?? 'posted');
  const [notes, setNotes] = useState(transaction?.notes ?? '');
  const [splitRows, setSplitRows] = useState<SplitFormRow[] | null>(
    transaction?.splits?.map((split) => ({ ...split, amountText: displayCents(Math.abs(split.amountCents)) })) ?? null,
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const typeCategories = categories.filter((category) => category.kind === kind);

  function changeAmount(value: string): void {
    setAmount(value);
    if (splitRows?.length) {
      try {
        const cents = signedAmount(parseLocalizedCents(value), kind);
        const portions = allocateCents(cents, splitRows.map(() => 1));
        setSplitRows(splitRows.map((split, index) => ({
          ...split,
          amountCents: portions[index] ?? 0,
          amountText: displayCents(Math.abs(portions[index] ?? 0)),
        })));
      } catch {
        // The value is incomplete while the person is typing.
      }
    }
  }

  function changeKind(nextKind: Transaction['kind']): void {
    setKind(nextKind);
    const matching = categories.find((category) => category.kind === nextKind && category.parentId);
    if (matching) setCategoryId(matching.id);
    if (nextKind === 'transfer') setSplitRows(null);
  }

  function enableSplit(): void {
    try {
      const total = signedAmount(parseLocalizedCents(amount), kind);
      const portions = allocateCents(total, [1, 1]);
      const available = typeCategories.filter((category) => category.parentId);
      setSplitRows([
        { categoryId: categoryId || available[0]?.id || '', amountCents: portions[0] ?? 0, amountText: displayCents(Math.abs(portions[0] ?? 0)) },
        { categoryId: available[1]?.id ?? available[0]?.id ?? '', amountCents: portions[1] ?? 0, amountText: displayCents(Math.abs(portions[1] ?? 0)) },
      ]);
    } catch {
      setError('Informe o valor antes de dividir a transação.');
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const totalCents = signedAmount(parseLocalizedCents(amount), kind);
      const splits = splitRows?.map((row) => {
        const { amountText, ...split } = row;
        return { ...split, amountCents: signedAmount(Math.abs(parseLocalizedCents(amountText)), kind) };
      });
      await onSave({
        accountId,
        date,
        amountCents: totalCents,
        description,
        kind,
        categoryId: categoryId || undefined,
        status,
        notes: notes || undefined,
        splits,
      });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Não foi possível salvar o lançamento.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card editor-form transaction-form" onSubmit={submit}>
      <div className="form-heading"><div><h2>{transaction ? 'Editar lançamento' : 'Novo lançamento'}</h2><p>O valor é salvo em centavos inteiros neste aparelho.</p></div><button type="button" className="icon-button" aria-label="Fechar formulário" onClick={onCancel}>×</button></div>
      {accounts.length === 0 ? <div className="empty-state compact-empty"><strong>Adicione uma conta primeiro</strong><p>Todo lançamento precisa pertencer a uma conta.</p></div> : (
        <>
          <div className="form-grid">
            <label>Tipo<select value={kind} onChange={(event) => changeKind(event.target.value as Transaction['kind'])}><option value="expense">Despesa</option><option value="income">Receita</option><option value="transfer">Transferência</option></select></label>
            <label>Conta<select required value={accountId} onChange={(event) => setAccountId(event.target.value)}>{accounts.map((account) => <option value={account.id} key={account.id}>{account.name}</option>)}</select></label>
            <label>Valor<input required inputMode="decimal" value={amount} onChange={(event) => changeAmount(event.target.value)} placeholder="0,00" /></label>
            <label>Data<input required type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
            <label>Descrição<input required maxLength={160} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Ex.: Supermercado" /></label>
            <label>Categoria<select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}><option value="">Sem categoria</option>{typeCategories.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}</select></label>
            <label>Situação<select value={status} onChange={(event) => setStatus(event.target.value as Transaction['status'])}><option value="posted">Lançada</option><option value="pending">Pendente</option></select></label>
            <label className="form-span-2">Observações<textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} maxLength={2000} placeholder="Opcional" /></label>
          </div>
          {kind !== 'transfer' && (
            <div className="split-editor">
              {!splitRows ? <button type="button" className="text-link" onClick={enableSplit}>Dividir em categorias</button> : (
                <>
                  <div className="split-heading"><strong>Divisão da transação</strong><button type="button" className="text-link" onClick={() => setSplitRows(null)}>Remover divisão</button></div>
                  {splitRows.map((split, index) => (
                    <div className="split-row" key={index}>
                      <label className="sr-only" htmlFor={`split-category-${index}`}>Categoria da parte {index + 1}</label>
                      <select id={`split-category-${index}`} value={split.categoryId} onChange={(event) => setSplitRows(splitRows.map((row, rowIndex) => rowIndex === index ? { ...row, categoryId: event.target.value } : row))}>{typeCategories.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}</select>
                      <label className="sr-only" htmlFor={`split-amount-${index}`}>Valor da parte {index + 1}</label>
                      <input id={`split-amount-${index}`} inputMode="decimal" value={split.amountText} onChange={(event) => {
                        const amountText = event.target.value;
                        let amountCents = split.amountCents;
                        try { amountCents = signedAmount(parseLocalizedCents(amountText), kind); } catch { /* Keep partial input while editing. */ }
                        setSplitRows(splitRows.map((row, rowIndex) => rowIndex === index ? { ...row, amountText, amountCents } : row));
                      }} />
                      {splitRows.length > 2 && <button type="button" className="text-link" aria-label={`Remover parte ${index + 1}`} onClick={() => setSplitRows(splitRows.filter((_, rowIndex) => rowIndex !== index))}>×</button>}
                    </div>
                  ))}
                  <button type="button" className="text-link" onClick={() => setSplitRows([...splitRows, { categoryId: typeCategories.find((category) => category.parentId)?.id ?? '', amountCents: 0, amountText: '0,00' }])}>＋ Adicionar parte</button>
                  <small className="form-note">As partes precisam somar exatamente o total: {amount ? formatMoneyCents(signedAmount(parseLocalizedCentsSafe(amount), kind)) : '—'}</small>
                </>
              )}
            </div>
          )}
        </>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="form-actions">
        {onDelete && <button type="button" className="danger-button" onClick={() => void onDelete()}>Excluir</button>}
        <button type="button" className="secondary-button" onClick={onCancel}>Cancelar</button>
        <button className="primary-button" disabled={saving || accounts.length === 0}>{saving ? 'Salvando…' : 'Salvar lançamento'}</button>
      </div>
    </form>
  );
}

function signedAmount(amountCents: number, kind: Transaction['kind']): number {
  if (kind === 'income') return Math.abs(amountCents);
  if (kind === 'expense') return -Math.abs(amountCents);
  return amountCents;
}

function displayCents(cents: number): string {
  return (Math.abs(cents) / 100).toFixed(2).replace('.', ',');
}

function localDate(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function defaultCategory(categories: Category[], kind: Transaction['kind']): string {
  return categories.find((category) => category.kind === kind && category.parentId)?.id ?? '';
}

function parseLocalizedCentsSafe(value: string): number {
  try { return parseLocalizedCents(value); } catch { return 0; }
}

function formatDate(date: string): string {
  return date.split('-').reverse().join('/');
}
