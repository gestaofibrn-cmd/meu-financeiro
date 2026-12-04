import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useFinanceStore } from './state/finance-store';
import { DashboardPage } from './features/DashboardPage';
import { SignInPage } from './cloud/SignInPage';
import { supabase } from './cloud/supabase';
import type { Session } from '@supabase/supabase-js';

const AccountsPage = lazy(() => import('./features/AccountsPage').then((module) => ({ default: module.AccountsPage })));
const CategoriesPage = lazy(() => import('./features/CategoriesPage').then((module) => ({ default: module.CategoriesPage })));
const ImportPage = lazy(() => import('./features/ImportPage').then((module) => ({ default: module.ImportPage })));
const TransactionsPage = lazy(() => import('./features/TransactionsPage').then((module) => ({ default: module.TransactionsPage })));
const ConnectionsPage = lazy(() => import('./features/ConnectionsPage').then((module) => ({ default: module.ConnectionsPage })));

const coreSections = [
  { name: 'Início', icon: '⌂' }, { name: 'Transações', icon: '⇄' },
  { name: 'Orçamento', icon: '◷' }, { name: 'Contas', icon: '▤' },
  { name: 'Categorias', icon: '◉' }, { name: 'Importar', icon: '⇧' }, { name: 'Conexões', icon: '⌁' },
];
const futureSections = ['Cartões', 'Recorrências', 'Fluxo de caixa', 'Metas', 'Patrimônio', 'Investimentos', 'Dívidas', 'Relatórios', 'Insights', 'Imposto de renda', 'Planejamento', 'Configurações'];

function App() {
  const [active, setActive] = useState('Início');
  const [moreOpen, setMoreOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [month, setMonth] = useState(localMonth());
  const [privacy, setPrivacy] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const autoSyncAttempt = useRef('');
  const finance = useFinanceStore();
  const testMode = import.meta.env.MODE === 'test';

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => { if (active) { setSession(data.session); setAuthLoading(false); } });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setAuthLoading(false);
      if (!nextSession && !testMode) void useFinanceStore.getState().resetCloudSession();
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);
  useEffect(() => { if (session) void finance.hydrate(session.user.id); }, [session?.user.id]);
  useEffect(() => { if (testMode) void finance.hydrate(); }, [testMode]);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update); window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);
  useEffect(() => {
    if (!session || !finance.initialized || !online || finance.syncBusy || !finance.proxySettings.proxyUrl) return;
    const last = finance.lastPluggySyncAt ? new Date(finance.lastPluggySyncAt).getTime() : 0;
    if (Date.now() - last < 6 * 60 * 60 * 1000) return;
    const attemptKey = `${finance.proxySettings.proxyUrl}:${finance.lastPluggySyncAt ?? 'first'}`;
    if (autoSyncAttempt.current === attemptKey) return;
    autoSyncAttempt.current = attemptKey;
    void finance.syncPluggy().catch(() => undefined);
  }, [session?.user.id, finance.initialized, finance.proxySettings.proxyUrl, finance.lastPluggySyncAt, finance.syncBusy, online]);

  function navigate(page: string): void { setActive(page); setMoreOpen(false); }

  if (authLoading) return <main className="auth-shell"><div className="loading-state" role="status">Verificando seu acesso…</div></main>;
  if (!session && !testMode) return <SignInPage />;

  return <div className={`app-shell${dark ? ' theme-dark' : ''}`}>
    <aside className="sidebar" aria-label="Navegação principal">
      <a className="brand" href="#inicio" onClick={() => navigate('Início')}><span className="brand-mark" aria-hidden="true">f</span><span>finanças<span className="brand-period">.</span></span></a>
      <span className="nav-caption">SEU ESPAÇO</span>
      <nav>{coreSections.map((section) => <NavButton key={section.name} section={section} active={active} onClick={() => navigate(section.name)} />)}
        <span className="nav-caption secondary-caption">EM BREVE</span>
        {futureSections.map((name) => <NavButton key={name} section={{ name, icon: '·' }} active={active} onClick={() => navigate(name)} />)}
      </nav>
      <div className="sidebar-footer"><span className="privacy-dot" /> Sincronizado com segurança</div>
    </aside>

    <main className="main-area">
      <header className="topbar">
        <div className="mobile-brand"><span className="brand-mark">f</span> finanças<span className="brand-period">.</span></div>
        <div className="topbar-right"><span className={`connection ${online ? '' : 'offline'}`}><span className="connection-dot" /> {online ? 'Nuvem sincronizada' : 'Sem conexão'}</span>{session && <><span className="account-email">{session.user.email}</span><button className="text-button" onClick={() => void supabase.auth.signOut()}>Sair</button></>}<button className="icon-button" aria-label="Alternar tema" onClick={() => setDark(!dark)}>{dark ? '☼' : '◐'}</button></div>
      </header>
      <section className="page-content" aria-live="polite">
        {finance.loading ? <div className="loading-state" role="status">Abrindo seus dados na nuvem…</div> : finance.error ? <div className="error-state" role="alert"><strong>Não foi possível abrir seus dados.</strong><p>{finance.error}</p><button className="secondary-button" onClick={() => { finance.clearError(); void finance.hydrate(session?.user.id); }}>Tentar novamente</button></div> : <>
          {finance.legacyAvailable && <section className="cloud-migration-banner"><div><strong>Encontramos dados antigos neste navegador</strong><p>Copie contas, categorias e lançamentos para sua nuvem. A cópia antiga continuará intacta neste aparelho até você decidir removê-la.</p></div><button className="primary-button" onClick={() => { if (window.confirm('Copiar os dados financeiros deste navegador para sua conta na nuvem?')) void finance.migrateLegacy().catch((error: unknown) => window.alert(error instanceof Error ? error.message : 'Não foi possível copiar os dados.')); }}>Copiar para a nuvem</button></section>}
          <Suspense fallback={<div className="loading-state" role="status">Abrindo esta área…</div>}>
            {active === 'Início' && <DashboardPage accounts={finance.accounts} categories={finance.categories} transactions={finance.transactions} month={month} onMonthChange={setMonth} privacy={privacy} onPrivacyChange={() => setPrivacy((value) => !value)} dataSource={finance.dataSource} onNavigate={navigate} onLoadDemo={() => void finance.addDemoData(240).catch((error: unknown) => window.alert(error instanceof Error ? error.message : 'Não foi possível criar a demonstração.'))} onClearDemo={() => { if (window.confirm('Remover os lançamentos fictícios da demonstração?')) void finance.clearDemoData(); }} />}
            {active === 'Contas' && <AccountsPage accounts={finance.accounts} onSave={finance.addAccount} onEdit={finance.editAccount} onArchive={finance.setAccountArchived} />}
            {active === 'Categorias' && <CategoriesPage categories={finance.categories} onSave={finance.addCategory} onEdit={finance.editCategory} onMerge={finance.mergeCategories} />}
            {active === 'Transações' && <TransactionsPage accounts={finance.accounts} categories={finance.categories} transactions={finance.transactions} onCreate={finance.addTransaction} onUpdate={finance.editTransaction} onDelete={finance.removeTransaction} onBulkEdit={finance.bulkEdit} />}
            {active === 'Importar' && <ImportPage accounts={finance.accounts} onImport={finance.importTransactions} />}
            {active === 'Conexões' && <ConnectionsPage ownerUserId={session?.user.id ?? ''} connections={finance.connections} syncLogs={finance.syncLogs} settings={finance.proxySettings} lastSync={finance.lastPluggySyncAt} busy={finance.syncBusy} message={finance.syncMessage} onSave={finance.configureProxy} onSync={finance.syncPluggy} />}
            {!coreSections.some((section) => section.name === active) && <div className="empty-route"><span className="empty-route-icon" aria-hidden="true">✦</span><p className="welcome-label">PRÓXIMAS FASES</p><h2>{active}</h2><p>Esta área será construída nas próximas etapas do projeto.</p><button className="primary-button" onClick={() => navigate('Início')}>Voltar ao início <span>→</span></button></div>}
          </Suspense>
        </>}
      </section>
    </main>

    {moreOpen && <div className="more-menu" role="dialog" aria-label="Mais áreas">{['Categorias', 'Importar', 'Conexões', 'Orçamento', ...futureSections].map((name) => <button key={name} onClick={() => navigate(name)}>{name}<span>→</span></button>)}</div>}
    <nav className="bottom-nav" aria-label="Navegação principal">
      {coreSections.slice(0, 4).map((section) => <button key={section.name} className={active === section.name ? 'active' : ''} onClick={() => navigate(section.name)}><span aria-hidden="true">{section.icon}</span>{section.name}</button>)}
      <button className={moreOpen || ['Categorias', 'Importar', 'Conexões', ...futureSections].includes(active) ? 'active' : ''} aria-expanded={moreOpen} onClick={() => setMoreOpen((value) => !value)}><span aria-hidden="true">•••</span>Mais</button>
    </nav>
  </div>;
}

function NavButton({ section, active, onClick }: { section: { name: string; icon: string }; active: string; onClick: () => void }) {
  return <button className={`nav-link${active === section.name ? ' active' : ''}`} onClick={onClick} aria-current={active === section.name ? 'page' : undefined}><span className="nav-icon" aria-hidden="true">{section.icon}</span><span>{section.name}</span></button>;
}

function localMonth(): string { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`; }

export default App;
