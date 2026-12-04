import { makeDefaultCategories, type Category, type CategoryKind } from '@financas/shared';
import { z } from 'zod';
import { db, type FinanceDatabase } from './schema';
import { createId } from './ids';

const categoryInputSchema = z.object({
  parentId: z.string().optional(),
  name: z.string().trim().min(1, 'Informe um nome para a categoria.').max(60),
  kind: z.enum(['expense', 'income', 'transfer']),
  color: z.string().regex(/^#[\da-f]{6}$/i),
  icon: z.string().min(1).max(8),
  essential: z.boolean().optional(),
});

export type CategoryInput = z.input<typeof categoryInputSchema>;

export async function ensureDefaultCategories(database: FinanceDatabase = db): Promise<void> {
  if ((await database.categories.count()) > 0) return;
  await database.categories.bulkAdd(makeDefaultCategories());
}

export async function createCategory(
  input: CategoryInput,
  database: FinanceDatabase = db,
): Promise<Category> {
  const values = categoryInputSchema.parse(input);
  if (values.parentId) {
    const parent = await database.categories.get(values.parentId);
    if (!parent || parent.parentId) throw new Error('Escolha uma categoria principal.');
    if (parent.kind !== values.kind) throw new Error('A subcategoria deve ter o mesmo tipo da categoria principal.');
  }
  const category: Category = { ...values, id: createId('category'), archived: false };
  await database.categories.add(category);
  return category;
}

export async function updateCategory(
  id: string,
  changes: Partial<Pick<Category, 'name' | 'color' | 'icon' | 'essential' | 'archived'>>,
  database: FinanceDatabase = db,
): Promise<void> {
  const name = changes.name?.trim();
  if (name !== undefined && (name.length === 0 || name.length > 60)) {
    throw new Error('O nome precisa ter entre 1 e 60 caracteres.');
  }
  const category = await database.categories.get(id);
  if (!category) throw new Error('Categoria não encontrada.');
  await database.transaction('rw', database.categories, async () => {
    await database.categories.update(id, { ...changes, ...(name ? { name } : {}) });
    if (!category.parentId && changes.archived !== undefined) {
      await database.categories.where('parentId').equals(id).modify({ archived: changes.archived });
    }
  });
}

export async function mergeCategories(
  sourceId: string,
  targetId: string,
  database: FinanceDatabase = db,
): Promise<void> {
  if (sourceId === targetId) throw new Error('Escolha duas categorias diferentes.');
  await database.transaction('rw', database.categories, database.transactions, async () => {
    const [source, target] = await Promise.all([
      database.categories.get(sourceId),
      database.categories.get(targetId),
    ]);
    if (!source || !target) throw new Error('Categoria não encontrada.');
    if (source.archived || target.archived) throw new Error('Restaure as categorias antes de mesclar.');
    if (source.kind !== target.kind) throw new Error('Só é possível mesclar categorias do mesmo tipo.');
    const sourceChildren = await database.categories.where('parentId').equals(sourceId).toArray();
    if (target.parentId && sourceChildren.length > 0) {
      throw new Error('Mova as subcategorias antes de mesclar categorias principais.');
    }

    const transactions = await database.transactions.toArray();
    const changed = transactions
      .filter(
        (transaction) =>
          transaction.categoryId === sourceId || transaction.splits?.some((split) => split.categoryId === sourceId),
      )
      .map((transaction) => ({
        ...transaction,
        categoryId: transaction.categoryId === sourceId ? targetId : transaction.categoryId,
        splits: transaction.splits?.map((split) =>
          split.categoryId === sourceId ? { ...split, categoryId: targetId } : split,
        ),
        userEdited: {
          ...transaction.userEdited,
          categoryId: true as const,
          ...(transaction.splits ? { splits: true as const } : {}),
        },
      }));
    if (changed.length) await database.transactions.bulkPut(changed);

    if (!target.parentId) {
      for (const child of sourceChildren) {
        await database.categories.update(child.id, { parentId: targetId, color: target.color });
      }
    }
    await database.categories.delete(sourceId);
  });
}

export async function listCategories(
  kind?: CategoryKind,
  database: FinanceDatabase = db,
): Promise<Category[]> {
  const categories = kind
    ? await database.categories.where('kind').equals(kind).toArray()
    : await database.categories.toArray();
  return categories.filter((category) => !category.archived).sort((left, right) => left.name.localeCompare(right.name, 'pt-BR'));
}
