import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import type { Account } from '@financas/shared';
import { mapCsvRows, parseCsvText, type CsvMapping } from '../imports/csv';
import { parsePluggyJson } from '../imports/pluggy-json';
import type { ImportedTransaction } from '../db/transactions';

interface ImportPageProps {
  accounts: Account[];
  onImport: (accountId: string, rows: ImportedTransaction[]) => Promise<{ added: number; skipped: number }>;
}

const fieldNames: Array<[keyof CsvMapping, string]> = [
  ['dateIndex', 'Data'], ['descriptionIndex', 'Descrição'], ['amountIndex', 'Valor'],
  ['categoryIndex', 'Categoria'], ['statusIndex', 'Situação'],
];

export function ImportPage({ accounts, onImport }: ImportPageProps) {
  const [accountId, setAccountId] = useState(accounts.find((account) => !account.archived)?.id ?? '');
  const [fileName, setFileName] = useState('');
  const [csvRows, setCsvRows] = useState<string[][]>([]);
  const [jsonRows, setJsonRows] = useState<ImportedTransaction[] | null>(null);
  const [mapping, setMapping] = useState<CsvMapping>({ dateIndex: 0, descriptionIndex: 1, amountIndex: 2 });
  const [error, setError] = useState('');
  const [result, setResult] = useState('');
  const [saving, setSaving] = useState(false);
  const headers = csvRows[0] ?? [];
  const isCsv = csvRows.length > 0;
  const preview = useMemo(() => {
    if (jsonRows) return jsonRows.slice(0, 4);
    if (!isCsv || !accountId) return [];
    try { return mapCsvRows(csvRows.slice(0, 5), mapping); } catch { return []; }
  }, [jsonRows, csvRows, mapping, accountId, isCsv]);

  async function readFile(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setError(''); setResult(''); setCsvRows([]); setJsonRows(null);
    try {
      const text = await file.text();
      if (file.name.toLocaleLowerCase('pt-BR').endsWith('.json')) {
        setJsonRows(parsePluggyJson(text));
      } else {
        const rows = parseCsvText(text);
        if (rows.length < 2) throw new Error('O arquivo precisa ter cabeçalho e ao menos uma transação.');
        setCsvRows(rows);
        const normalized = rows[0].map((header) => header.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
        const guess = (terms: string[]) => normalized.findIndex((header) => terms.some((term) => header.includes(term)));
        const dateIndex = guess(['data', 'date']);
        const descriptionIndex = guess(['descricao', 'description', 'historico', 'memo']);
        const amountIndex = guess(['valor', 'amount']);
        const categoryIndex = guess(['categoria', 'category']);
        const statusIndex = guess(['status', 'situacao']);
        setMapping({ dateIndex: dateIndex >= 0 ? dateIndex : 0, descriptionIndex: descriptionIndex >= 0 ? descriptionIndex : Math.min(1, normalized.length - 1), amountIndex: amountIndex >= 0 ? amountIndex : Math.min(2, normalized.length - 1), ...(categoryIndex >= 0 ? { categoryIndex } : {}), ...(statusIndex >= 0 ? { statusIndex } : {}) });
      }
    } catch (readError) {
      setError(readError instanceof Error ? readError.message : 'Não foi possível ler este arquivo.');
    }
  }

  function changeMapping(field: keyof CsvMapping, value: string): void {
    setMapping((current) => {
      if (value === '') {
        const next = { ...current }; delete next[field]; return next;
      }
      return { ...current, [field]: Number(value) };
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); setError(''); setResult(''); setSaving(true);
    try {
      const rows = jsonRows ?? mapCsvRows(csvRows, mapping);
      const imported = await onImport(accountId, rows);
      setResult(`${imported.added} importadas · ${imported.skipped} duplicadas ignoradas.`);
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : 'Não foi possível importar este arquivo.');
    } finally { setSaving(false); }
  }

  return <div className="feature-page import-page">
    <div className="feature-heading"><div><p className="eyebrow">TRAGA SEU HISTÓRICO</p><h1>Importar dados</h1><p className="intro">Os arquivos são processados neste aparelho.</p></div></div>
    <form className="card editor-form import-card" onSubmit={submit}>
      <div className="form-heading"><div><h2>Escolha a conta e o arquivo</h2><p>CSV de banco ou JSON exportado da Pluggy.</p></div></div>
      {accounts.filter((account) => !account.archived).length === 0 ? <div className="empty-state compact-empty"><strong>Adicione uma conta primeiro</strong><p>Escolha a conta que receberá os lançamentos importados.</p></div> : <>
        <div className="form-grid import-controls">
          <label>Conta<select required value={accountId} onChange={(event) => setAccountId(event.target.value)}>{accounts.filter((account) => !account.archived).map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select></label>
          <label className="file-picker">Arquivo CSV ou JSON<input required type="file" accept=".csv,.json,text/csv,application/json" onChange={(event) => void readFile(event)} /></label>
        </div>
        {fileName && <p className="form-note">Arquivo selecionado: {fileName}</p>}
        {isCsv && <section className="mapping-section"><h3>Mapeie as colunas do CSV</h3><p>Confira se cada campo corresponde ao cabeçalho correto.</p><div className="mapping-grid">{fieldNames.map(([key, label]) => <label key={key}>{label}<select required={key === 'dateIndex' || key === 'descriptionIndex' || key === 'amountIndex'} value={mapping[key] ?? ''} onChange={(event) => changeMapping(key, event.target.value)}><option value="">Não importar</option>{headers.map((header, index) => <option value={index} key={index}>{header || `Coluna ${index + 1}`}</option>)}</select></label>)}</div></section>}
        {(isCsv || jsonRows) && <section className="import-preview"><div className="card-heading"><div><h3>Prévia</h3><p>{jsonRows ? `${jsonRows.length} transações identificadas` : `${csvRows.length - 1} linhas no arquivo · mostrando até 4`}</p></div></div>{preview.length ? <div className="preview-table"><div><b>Data</b><b>Descrição</b><b>Valor</b><b>Categoria</b></div>{preview.map((row, index) => <div key={index}><span>{row.date}</span><span>{row.description}</span><span>{(row.amountCents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span><span>{row.categoryId ?? 'Sem categoria'}</span></div>)}</div> : <p className="form-note">Ajuste o mapeamento para visualizar as linhas.</p>}</section>}
        {error && <p className="form-error" role="alert">{error}</p>}{result && <p className="form-success" role="status">{result}</p>}
        <div className="form-actions"><button className="primary-button" disabled={saving || (!isCsv && !jsonRows)}>{saving ? 'Importando…' : 'Importar transações'}</button></div>
      </>}
    </form>
    <p className="import-privacy-note">A importação não envia seu arquivo para um servidor. Linhas repetidas são identificadas e ignoradas.</p>
  </div>;
}
