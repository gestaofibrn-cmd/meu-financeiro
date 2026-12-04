import { useState, type FormEvent } from 'react';
import { formatMoneyCents, type Account } from '@financas/shared';
import { accountKindLabel, type AccountInput } from '../db/accounts';
import { parseLocalizedCents } from '@financas/shared';

interface AccountsPageProps {
  accounts: Account[];
  onSave: (input: AccountInput) => Promise<void>;
  onEdit: (id: string, changes: Partial<Pick<Account, 'name' | 'kind' | 'includeInNetWorth'>>) => Promise<void>;
  onArchive: (id: string, archived: boolean) => Promise<void>;
}

const accountKinds: Account['kind'][] = ['checking', 'savings', 'cash', 'credit_card', 'investment', 'other'];

export function AccountsPage({ accounts, onSave, onEdit, onArchive }: AccountsPageProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<Account['kind']>('checking');
  const [balance, setBalance] = useState('0,00');
  const [includeInNetWorth, setIncludeInNetWorth] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const visibleAccounts = accounts.filter((account) => !account.archived);
  const total = visibleAccounts.filter((account) => account.includeInNetWorth).reduce((sum, account) => sum + account.balanceCents, 0);

  function startNew(): void {
    setEditing(null);
    setName('');
    setKind('checking');
    setBalance('0,00');
    setIncludeInNetWorth(true);
    setError('');
    setFormOpen(true);
  }

  function startEdit(account: Account): void {
    setEditing(account);
    setName(account.name);
    setKind(account.kind);
    setBalance('');
    setIncludeInNetWorth(account.includeInNetWorth);
    setError('');
    setFormOpen(true);
  }

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editing) {
        await onEdit(editing.id, { name, kind, includeInNetWorth });
      } else {
        await onSave({ kind, name, balanceCents: parseLocalizedCents(balance), includeInNetWorth });
      }
      setFormOpen(false);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Não foi possível salvar a conta.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="feature-page">
      <div className="feature-heading">
        <div><p className="eyebrow">SEU DINHEIRO, ORGANIZADO</p><h1>Contas</h1><p className="intro">Saldos e contas que você acompanha neste aparelho.</p></div>
        <button className="primary-button" onClick={startNew}>Adicionar conta <span>＋</span></button>
      </div>

      <div className="card account-summary"><div><span>Saldo líquido das contas ativas</span><strong>{formatMoneyCents(total)}</strong><small>Faturas de cartão são descontadas do total.</small></div><span className="account-summary-count">{visibleAccounts.length} {visibleAccounts.length === 1 ? 'conta' : 'contas'}</span></div>

      {formOpen && (
        <form className="card editor-form" onSubmit={submit}>
          <div className="form-heading"><div><h2>{editing ? 'Editar conta' : 'Nova conta'}</h2><p>O saldo inicial pode ser ajustado com um lançamento.</p></div><button type="button" className="icon-button" aria-label="Fechar formulário" onClick={() => setFormOpen(false)}>×</button></div>
          <div className="form-grid">
            <label>Nome da conta<input required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder="Ex.: Conta principal" /></label>
            <label>Tipo<select value={kind} onChange={(event) => setKind(event.target.value as Account['kind'])}>{accountKinds.map((value) => <option key={value} value={value}>{accountKindLabel(value)}</option>)}</select></label>
            {!editing && <label>Saldo inicial<input inputMode="decimal" value={balance} onChange={(event) => setBalance(event.target.value)} placeholder="0,00" /></label>}
            <label className="check-label"><input type="checkbox" checked={includeInNetWorth} onChange={(event) => setIncludeInNetWorth(event.target.checked)} /> Incluir no saldo total</label>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setFormOpen(false)}>Cancelar</button><button className="primary-button" disabled={saving}>{saving ? 'Salvando…' : 'Salvar conta'}</button></div>
        </form>
      )}

      <section className="card table-card">
        <div className="card-heading"><div><h2>Suas contas</h2><p>Contas arquivadas ficam fora dos totais.</p></div></div>
        {visibleAccounts.length === 0 ? (
          <div className="empty-state"><span className="empty-state-icon">▤</span><strong>Nenhuma conta por enquanto</strong><p>Adicione uma conta manual para começar seu histórico.</p><button className="text-link" onClick={startNew}>Adicionar uma conta →</button></div>
        ) : visibleAccounts.map((account) => (
          <div className="account-item" key={account.id}>
            <span className="account-icon" style={{ background: account.color ?? '#e8f1eb' }}>{account.icon ?? '▤'}</span>
            <div className="account-item-copy"><strong>{account.name}</strong><small>{account.kind === 'credit_card' ? 'Cartão de crédito · fatura em aberto' : accountKindLabel(account.kind)}{account.includeInNetWorth ? '' : ' · fora do saldo total'}</small></div>
            <strong className="account-item-balance">{formatMoneyCents(account.balanceCents)}</strong>
            <button className="text-link" onClick={() => startEdit(account)}>Editar</button>
            <button className="subtle-button" onClick={() => void onArchive(account.id, true)}>Arquivar</button>
          </div>
        ))}
      </section>

      {accounts.some((account) => account.archived) && (
        <section className="card table-card archived-list">
          <div className="card-heading"><div><h2>Arquivadas</h2><p>O histórico dessas contas permanece guardado.</p></div></div>
          {accounts.filter((account) => account.archived).map((account) => (
            <div className="account-item" key={account.id}>
              <span className="account-icon muted-account">▤</span>
              <div className="account-item-copy"><strong>{account.name}</strong><small>{accountKindLabel(account.kind)}</small></div>
              <strong className="account-item-balance">{formatMoneyCents(account.balanceCents)}</strong>
              <button className="text-link" onClick={() => void onArchive(account.id, false)}>Restaurar</button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
