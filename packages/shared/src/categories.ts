export type CategoryParentRef = {
  id: number;
  parentId: number | null;
  sortOrder?: number;
};

export type CategoryTreeItem<T> = T & { children: CategoryTreeItem<T>[] };

export function buildCategoryTree<T extends CategoryParentRef>(rows: T[]): CategoryTreeItem<T>[] {
  const sorted = [...rows].sort(
    (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.id - b.id,
  );
  const nodes = new Map<number, CategoryTreeItem<T>>();
  for (const row of sorted) nodes.set(row.id, { ...row, children: [] });

  const roots: CategoryTreeItem<T>[] = [];
  for (const node of nodes.values()) {
    const parent = node.parentId === null ? undefined : nodes.get(node.parentId);
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  return roots;
}

/** 返回以 categoryId 为根的整棵子树 id（包含自身）；id 不存在时返回空数组 */
export function getCategorySubtreeIds<T extends CategoryParentRef>(
  rows: T[],
  categoryId: number,
): number[] {
  if (!rows.some((row) => row.id === categoryId)) return [];
  const childrenByParent = new Map<number, number[]>();
  for (const row of rows) {
    if (row.parentId === null) continue;
    const list = childrenByParent.get(row.parentId) ?? [];
    list.push(row.id);
    childrenByParent.set(row.parentId, list);
  }
  const result: number[] = [];
  const seen = new Set<number>();
  const queue = [categoryId];
  while (queue.length > 0) {
    const current = queue.shift() as number;
    if (seen.has(current)) continue;
    seen.add(current);
    result.push(current);
    for (const childId of childrenByParent.get(current) ?? []) queue.push(childId);
  }
  return result;
}

/** 返回从根到当前节点的分类路径（包含自身）；不存在时返回空数组 */
export function getCategoryPath<T extends CategoryParentRef>(rows: T[], categoryId: number): T[] {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const path: T[] = [];
  const seen = new Set<number>();
  let current = byId.get(categoryId);
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    path.unshift(current);
    current = current.parentId === null ? undefined : byId.get(current.parentId);
  }
  return path;
}

export function isLeafCategory<T extends CategoryParentRef>(rows: T[], categoryId: number): boolean {
  const exists = rows.some((row) => row.id === categoryId);
  if (!exists) return false;
  return !rows.some((row) => row.parentId === categoryId);
}

export function flattenCategoryTree<T extends CategoryParentRef & { children: CategoryTreeItem<T>[] }>(
  tree: CategoryTreeItem<T>[],
  depth = 0,
): Array<T & { depth: number }> {
  const result: Array<T & { depth: number }> = [];
  for (const node of tree) {
    const { children, ...rest } = node;
    result.push({ ...(rest as T), depth });
    if (children.length > 0) result.push(...flattenCategoryTree(children, depth + 1));
  }
  return result;
}