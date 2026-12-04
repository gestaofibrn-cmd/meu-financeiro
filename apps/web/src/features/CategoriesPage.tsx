import { useMemo, useState, type FormEvent } from 'react';
import type { Category, CategoryKind } from '@financas/shared';
import type { CategoryInput } from '../db/categories';

interface CategoriesPageProps {
  categories: Category[];
  onSave: (input: CategoryInput) => Promise<void>;
  onEdit: (id: string, changes: Partial<Pick<Category, 'name' | 'color' | 'icon' | 'essential' | 'archived'>>) => Promise<void>;
  onMerge: (sourceId: string, targetId: string) => Promise<void>;
}

const kindLabels: Record<CategoryKind, string> = { expense: 'Despesa', income: 'Receita', transfer: 'Transferência' };

export function CategoriesPage({ categories, onSave, onEdit, onMerge }: CategoriesPageProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<CategoryKind>('expense');
  const [parentId, setParentId] = useState('');
  const [color, setColor] = useState('#176b59');
  const [icon, setIcon] = useState('◒');
  const [essential, setEssential] = useState(false);
  const [error, setError] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [targetId, setTargetId] = useState('');
  const [mergeMessage, setMergeMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const roots = useMemo(() => categories.filter((category) => !category.parentId && !category.archived), [categories]);
  const grouped = useMemo(() => roots.map((root) => ({
    root,
    children: categories.filter((category) => category.parentId === root.id && !category.archived),
  })), [roots, categories]);

  function newCategory(): void {
    setEditing(null);
    setName('');
    setKind('expense');
    setParentId('');
    setColor('#176b59');
    setIcon('◒');
    setEssential(false);
    setError('');
    setFormOpen(true);
  }

  function editCategory(category: Category): void {
    setEditing(category);
    setName(category.name);
    setKind(category.kind);
    setParentId(category.parentId ?? '');
    setColor(category.color);
    setIcon(category.icon);
    setEssential(Boolean(category.essential));
    setError('');
    setFormOpen(true);
  }

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editing) {
        await onEdit(editing.id, { name, color, icon, essential });
      } else {
        await onSave({ name, kind, color, icon, essential, ...(parentId ? { parentId } : {}) });
      }
      setFormOpen(false);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Não foi possível salvar a categoria.');
    } finally {
      setSaving(false);
    }
  }

  async function submitMerge(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setMergeMessage('');
    try {
      await onMerge(sourceId, targetId);
      setMergeMessage('Categorias mescladas. Os lançamentos já usam a categoria escolhida.');
      setSourceId('');
      setTargetId('');
    } catch (mergeError) {
      setMergeMessage(mergeError instanceof Error ? mergeError.message : 'Não foi possível mesclar as categorias.');
    }
  }

  return (
    <div className="feature-page">
      <div className="feature-heading">
        <div><p className="eyebrow">SEU JEITO DE ORGANIZAR</p><h1>Categorias</h1><p className="intro">Categorias e subcategorias em português, editáveis por você.</p></div>
        <button className="primary-button" onClick={newCategory}>Nova categoria <span>＋</span></button>
      </div>

      {formOpen && (
        <form className="card editor-form" onSubmit={submit}>
          <div className="form-heading"><div><h2>{editing ? 'Editar categoria' : 'Criar categoria'}</h2><p>Use no máximo dois níveis: categoria e subcategoria.</p></div><button type="button" className="icon-button" aria-label="Fechar formulário" onClick={() => setFormOpen(false)}>×</button></div>
          <div className="form-grid">
            <label>Nome<input required maxLength={60} value={name} onChange={(event) => setName(event.target.value)} placeholder="Ex.: Moradia" /></label>
            {!editing && <label>Tipo<select value={kind} onChange={(event) => { setKind(event.target.value as CategoryKind); setParentId(''); }}>{Object.entries(kindLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>}
            {!editing && <label>Categoria principal<select value={parentId} onChange={(event) => setParentId(event.target.value)}><option value="">Criar como categoria principal</option>{roots.filter((root) => root.kind === kind).map((root) => <option key={root.id} value={root.id}>{root.name}</option>)}</select></label>}
            <label>Cor<input type="color" value={color} onChange={(event) => setColor(event.target.value)} /></label>
            <label>Ícone<input maxLength={8} value={icon} onChange={(event) => setIcon(event.target.value)} /></label>
            {kind === 'expense' && <label className="check-label"><input type="checkbox" checked={essential} onChange={(event) => setEssential(event.target.checked)} /> Despesa essencial</label>}
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setFormOpen(false)}>Cancelar</button><button className="primary-button" disabled={saving}>{saving ? 'Salvando…' : 'Salvar categoria'}</button></div>
        </form>
      )}

      <section className="category-groups">
        {grouped.map(({ root, children }) => (
          <article className="card category-group" key={root.id}>
            <div className="category-parent-row">
              <span className="category-dot" style={{ background: root.color }}>{root.icon}</span>
              <div className="category-copy"><strong>{root.name}</strong><small>{kindLabels[root.kind]}{root.essential ? ' · Essencial' : ''}</small></div>
              <span className="category-actions"><button className="text-link" onClick={() => editCategory(root)}>Editar</button><button className="text-link" onClick={() => void onEdit(root.id, { archived: true })}>Arquivar</button></span>
            </div>
            {children.map((child) => (
              <div className="category-child-row" key={child.id}>
                <span className="child-branch" aria-hidden="true">↳</span><span>{child.name}</span>
                <span className="category-actions"><button className="text-link" onClick={() => editCategory(child)}>Editar</button><button className="text-link" onClick={() => void onEdit(child.id, { archived: true })}>Arquivar</button></span>
              </div>
            ))}
          </article>
        ))}
      </section>

      {categories.some((category) => category.archived) && <section className="card archived-categories"><div className="card-heading"><div><h2>Arquivadas</h2><p>Você pode restaurar categorias quando precisar.</p></div></div>{categories.filter((category) => category.archived).map((category) => { const parentArchived = Boolean(category.parentId && categories.find((parent) => parent.id === category.parentId)?.archived); return <div className="category-child-row" key={category.id}><span>{category.parentId ? '↳ ' : ''}{category.name}</span>{parentArchived ? <small className="form-note">Restaure a principal primeiro</small> : <button className="text-link" onClick={() => void onEdit(category.id, { archived: false })}>Restaurar</button>}</div>; })}</section>}

      <form className="card merge-form" onSubmit={submitMerge}>
        <div className="card-heading"><div><h2>Mesclar categorias</h2><p>Os lançamentos serão reclassificados e o histórico fica preservado.</p></div></div>
        <div className="merge-fields">
          <label>De<select required value={sourceId} onChange={(event) => setSourceId(event.target.value)}><option value="">Escolha uma categoria</option>{categories.filter((category) => !category.archived).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
          <span className="merge-arrow" aria-hidden="true">→</span>
          <label>Para<select required value={targetId} onChange={(event) => setTargetId(event.target.value)}><option value="">Escolha o destino</option>{categories.filter((category) => !category.archived && category.id !== sourceId).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
          <button className="secondary-button" disabled={!sourceId || !targetId}>Mesclar</button>
        </div>
        {mergeMessage && <p className="form-note" role="status">{mergeMessage}</p>}
      </form>
    </div>
  );
}
