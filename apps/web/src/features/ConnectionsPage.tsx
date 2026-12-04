import { useEffect, useState, type FormEvent } from 'react';
import type { Connection, SyncLog } from '@financas/shared';
import type { ProxySettings, SyncResult } from '../sync/sync';

interface ConnectionsPageProps {
  ownerUserId: string;
  connections: Connection[];
  syncLogs: SyncLog[];
  settings: ProxySettings;
  lastSync?: string;
  busy: boolean;
  message: string;
  onSave: (settings: ProxySettings) => Promise<void>;
  onSync: () => Promise<SyncResult>;
}

export function ConnectionsPage({ ownerUserId, connections, syncLogs, settings, lastSync, busy, message, onSave, onSync }: ConnectionsPageProps) {
  const [proxyUrl, setProxyUrl] = useState(settings.proxyUrl);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [copyMessage, setCopyMessage] = useState('');

  useEffect(() => { setProxyUrl(settings.proxyUrl); }, [settings.proxyUrl]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setFormError('');
    try { await onSave({ proxyUrl, appToken: '' }); }
    catch (error) { setFormError(error instanceof Error ? error.message : 'Não foi possível salvar.'); }
    finally { setSaving(false); }
  }

  async function copyOwnerId() {
    try {
      await navigator.clipboard.writeText(ownerUserId);
      setCopyMessage('Código copiado.');
    } catch {
      setCopyMessage('Selecione e copie o código acima.');
    }
  }

  return <div className="feature-page">
    <div className="feature-heading"><div><p className="eyebrow">DADOS BANCÁRIOS</p><h1>Conexões</h1><p className="intro">Veja o estado dos bancos ligados e atualize seus lançamentos.</p></div></div>
    <section className="card connections-card"><div className="card-heading"><div><h2>Identificação da conta</h2><p>Este código restringe o acesso bancário à sua conta.</p><code className="account-id-value">{ownerUserId}</code>{copyMessage && <small className="form-note" role="status">{copyMessage}</small>}</div><button className="secondary-button" onClick={() => void copyOwnerId()}>Copiar código</button></div></section>
    <section className="card connections-card">
      <div className="card-heading"><div><h2>Instituições conectadas</h2><p>{lastSync ? `Última consulta: ${formatDateTime(lastSync)}` : 'Ainda não houve sincronização.'}</p></div><button className="secondary-button" onClick={() => void onSync().catch(() => undefined)} disabled={busy || !settings.proxyUrl}>{busy ? 'Atualizando…' : 'Sincronizar agora'}</button></div>
      {connections.length === 0 ? <div className="empty-state compact-empty"><strong>Nenhuma instituição adicionada</strong><p>Configure o proxy abaixo e informe os IDs dos itens MeuPluggy no Worker.</p></div> : <div className="connection-list">{connections.map((connection) => <article className="connection-item" key={connection.id}>
        {connection.logoUrl ? <img src={connection.logoUrl} alt="" className="connection-logo" /> : <span className="connection-logo-placeholder" aria-hidden="true">{connection.institutionName.slice(0, 1)}</span>}
        <div className="connection-details"><strong>{connection.institutionName}</strong><span>{statusLabel(connection)}{connection.lastUpdatedAt ? ` · Atualizado ${formatDateTime(connection.lastUpdatedAt)}` : ''}</span>{connection.error?.message && <small>{connection.error.message}</small>}</div>
        {expiryNotice(connection.consentExpiresAt) && <span className="consent-warning">{expiryNotice(connection.consentExpiresAt)}</span>}
      </article>)}</div>}
      <p className="form-note">Para conectar ou renovar o acesso, abra o painel MeuPluggy, crie/renove a conexão e atualize o ID do item no segredo ITEM_IDS do proxy. O MeuPluggy atualiza os dados automaticamente.</p>
    </section>

    <form className="card editor-form connections-card" onSubmit={(event) => void submit(event)}>
      <div className="form-heading"><div><h2>Conexão segura</h2><p>O app usa sua sessão protegida para consultar o proxy. As chaves bancárias permanecem no servidor.</p></div></div>
      <div className="form-grid"><label>Endereço do serviço<input type="url" required value={proxyUrl} onChange={(event) => setProxyUrl(event.target.value)} placeholder="https://financas-proxy.example.workers.dev" autoComplete="url" /></label></div>
      {formError && <p className="form-error" role="alert">{formError}</p>}{message && <p className={/concluída/.test(message) ? 'form-success' : 'form-error'} role="status">{message}</p>}
      <div className="form-actions"><button className="primary-button" disabled={saving}>{saving ? 'Salvando…' : 'Salvar configuração'}</button></div>
    </form>

    {syncLogs.length > 0 && <section className="card connections-card"><div className="card-heading"><div><h2>Atividade recente</h2><p>Resumo das últimas atualizações.</p></div></div><ul className="sync-log-list">{syncLogs.slice(0, 5).map((log) => <li key={log.id}><span>{formatDateTime(log.finishedAt)}</span><strong>{log.added} novos · {log.updated} atualizados</strong>{log.errors.length > 0 && <small>{errorSummary(log.errors.map((error) => error.code))}</small>}</li>)}</ul></section>}
    <p className="import-privacy-note">Contas e lançamentos sincronizam na nuvem entre os aparelhos que entrarem com o mesmo e-mail.</p>
  </div>;
}

function statusLabel(connection: Connection): string {
  const value = `${connection.status} ${connection.executionStatus ?? ''}`.toUpperCase();
  if (/LOGIN_ERROR|OUTDATED|EXPIRED|ERROR/.test(value)) return 'Acesso precisa de atenção';
  if (/UPDATED|SUCCESS/.test(value)) return 'Conectada';
  if (/UPDATING|RUNNING|WAITING/.test(value)) return 'Atualizando';
  return 'Estado recebido do banco';
}
function expiryNotice(value?: string | null): string {
  if (!value) return '';
  const days = Math.ceil((new Date(value).getTime() - Date.now()) / 86_400_000);
  if (days <= 1) return days < 0 ? 'Acesso expirado' : 'Expira em 1 dia';
  if (days <= 7) return `Expira em ${days} dias`;
  if (days <= 30) return `Renove nos próximos ${days} dias`;
  return '';
}
function errorSummary(codes: string[]): string {
  return [...new Set(codes.map((code) => code === 'UNSUPPORTED_CURRENCY' ? 'conta em moeda diferente de BRL ignorada' : 'falha ao consultar alguns dados'))].join('; ');
}
function formatDateTime(value: string): string { const date = new Date(value); return Number.isNaN(date.getTime()) ? value : date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }); }
