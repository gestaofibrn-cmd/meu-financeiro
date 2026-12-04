import { lazy, Suspense, useMemo } from 'react';
import { calculateDashboard, formatMoneyCents, type Account, type Category, type Transaction } from '@financas/shared';

const DashboardCharts = lazy(() => import('./DashboardCharts').then((module) => ({ default: module.DashboardCharts })));

interface DashboardPageProps {
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  month: string;
  onMonthChange: (month: string) => void;
  privacy: boolean;
  onPrivacyChange: () => void;
  dataSource: 'empty' | 'local' | 'demo';
  onNavigate: (page: string) => void;
  onLoadDemo: () => void;
  onClearDemo: () => void;
}

export function DashboardPage({
  accounts,
  categories,
  transactions,
  month,
  onMonthChange,
  privacy,
  onPrivacyChange,
  dataSource,
  onNavigate,
  onLoadDemo,
  onClearDemo,
}: DashboardPageProps) {
  const summary = useMemo(
    () => calculateDashboard(accounts, transactions, categories, month),
    [accounts, transactions, categories, month],
  );
  const monthOptions = useMemo(() => {
    const months = new Set(transactions.map((transaction) => transaction.date.slice(0, 7)));
    months.add(month);
    return [...months].sort().reverse();
  }, [transactions, month]);
  const showValues = (cents: number) => (privacy ? '•••••' : formatMoneyCents(cents));
  const hasTransactions = transactions.length > 0;

  return (
    <div className="dashboard-page">
      <div className="greeting-row">
        <div>
          <p className="eyebrow">{formattedToday()}</p>
          <h1>Seu dinheiro, com clareza.</h1>
          <p className="intro">Uma visão simples do que entra, sai e fica com você.</p>
        </div>
        <div className="dashboard-actions">
          <label className="sr-only" htmlFor="month-select">Mês do dashboard</label>
          <select id="month-select" className="month-picker" value={month} onChange={(event) => onMonthChange(event.target.value)}>
            {monthOptions.map((option) => <option value={option} key={option}>{formattedMonth(option)}</option>)}
          </select>
          <button className="icon-button" aria-label={privacy ? 'Mostrar valores' : 'Ocultar valores'} onClick={onPrivacyChange}>
            {privacy ? '◉' : '◌'}
          </button>
        </div>
      </div>

      {dataSource === 'demo' && (
        <div className="demo-banner" role="status">
          <span className="demo-mark">✦</span>
          <div><strong>Dados de demonstração</strong><span> Estes valores são fictícios e servem só para conhecer o app.</span></div>
          <button className="subtle-button" onClick={() => onNavigate('Transações')}>Ver lançamentos</button>
          <button className="text-link" onClick={onClearDemo}>Encerrar demonstração</button>
        </div>
      )}

      {!hasTransactions ? (
        <section className="welcome-card local-welcome">
          <div className="welcome-copy">
            <span className="welcome-label"><span className="sparkle">✦</span> UM NOVO COMEÇO</span>
            <h2>{accounts.length ? 'Seu espaço está pronto.' : 'Organize suas finanças no seu ritmo.'}</h2>
            <p>Adicione uma conta e comece manualmente, importe um arquivo ou conheça a demonstração. Seus registros ficam neste aparelho.</p>
            <div className="welcome-buttons">
              {!accounts.length && <button className="primary-button" onClick={() => onNavigate('Contas')}>Adicionar uma conta <span>→</span></button>}
              {accounts.length > 0 && <button className="primary-button" onClick={() => onNavigate('Transações')}>Criar meu primeiro lançamento <span>→</span></button>}
              <button className="secondary-button" onClick={() => onNavigate('Importar')}>Importar arquivo</button>
            </div>
          </div>
          <div className="welcome-art" aria-hidden="true">
            <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
            <div className="art-sun">✳</div>
            <div className="art-card"><span>SEU PRÓXIMO PASSO</span><b>Comece com calma.</b><i>✦</i></div>
          </div>
          <button className="demo-link" onClick={onLoadDemo}>Explorar com dados de demonstração <span aria-hidden="true">→</span></button>
        </section>
      ) : (
        <>
          <div className="grid kpis finance-kpis">
            <Kpi title="Saldo líquido das contas" value={showValues(summary.balanceCents)} note={`${accounts.filter((account) => !account.archived).length} contas ativas · faturas de cartão descontadas`} />
            <Kpi title="Receitas do mês" value={showValues(summary.incomeCents)} note="Entradas lançadas" tone="positive" />
            <Kpi title="Despesas do mês" value={showValues(summary.expenseCents)} note="Saídas lançadas" tone="negative" />
            <Kpi title="Resultado do mês" value={showValues(summary.resultCents)} note="Receitas menos despesas" tone={summary.resultCents >= 0 ? 'positive' : 'negative'} />
          </div>

          <Suspense fallback={<div className="grid two dashboard-charts"><section className="card chart-card chart-loading" role="status">Preparando gráficos…</section><section className="card chart-card chart-loading" aria-hidden="true" /></div>}>
            <DashboardCharts summary={summary} privacy={privacy} showValues={showValues} />
          </Suspense>

          <div className="grid two dashboard-lists">
            <section className="card list-card">
              <div className="card-heading"><div><h2>Maiores despesas</h2><p>{formattedMonth(month)}</p></div><button className="text-link" onClick={() => onNavigate('Transações')}>Ver todas →</button></div>
              {summary.topExpenses.length ? summary.topExpenses.map((expense) => {
                const category = categories.find((item) => item.id === expense.categoryId);
                return <div className="expense-row" key={expense.id}>
                  <span className="expense-icon" style={{ color: category?.color }}>{category?.icon ?? '•'}</span>
                  <span className="expense-info"><strong>{expense.description}</strong><small>{category?.name ?? 'Sem categoria'} · {formatDate(expense.date)}</small></span>
                  <b className="negative-value">{showValues(-expense.amountCents)}</b>
                </div>;
              }) : <EmptyChart message="Nenhuma despesa lançada neste mês." />}
            </section>

            <section className="card list-card">
              <div className="card-heading"><div><h2>Contas</h2><p>Seus saldos neste aparelho.</p></div><button className="text-link" onClick={() => onNavigate('Contas')}>Gerenciar →</button></div>
              {accounts.filter((account) => !account.archived).slice(0, 5).map((account) => (
                <div className="expense-row account-row" key={account.id}>
                  <span className="account-icon" style={{ background: account.color ?? '#e8f1eb' }}>{account.icon ?? '▤'}</span>
                  <span className="expense-info"><strong>{account.name}</strong><small>{account.kind === 'credit_card' ? 'Cartão · fatura em aberto' : accountKindLabel(account.kind)}</small></span>
                  <b>{showValues(account.balanceCents)}</b>
                </div>
              ))}
            </section>
          </div>
        </>
      )}
    </div>
  );
}

function Kpi({ title, value, note, tone }: { title: string; value: string; note: string; tone?: string }) {
  return <article className="card kpi"><h2>{title}</h2><div className={`v ${tone ?? ''}`}>{value}</div><div className="s">{note}</div></article>;
}

function EmptyChart({ message }: { message: string }) { return <div className="empty-chart">{message}</div>; }

function formattedToday(): string {
  return new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
    .format(new Date())
    .toLocaleUpperCase('pt-BR');
}

function formattedMonth(month: string): string {
  return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })
    .format(new Date(`${month}-01T12:00:00`));
}

function formatDate(date: string): string {
  return date.split('-').reverse().join('/');
}

function accountKindLabel(kind: Account['kind']): string {
  const labels: Record<Account['kind'], string> = {
    checking: 'Conta corrente',
    savings: 'Poupança',
    credit_card: 'Cartão de crédito',
    cash: 'Dinheiro',
    investment: 'Investimento',
    other: 'Outra conta',
  };
  return labels[kind];
}
