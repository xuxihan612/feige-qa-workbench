export type SortDirection = 'asc' | 'desc' | null;

export interface SortState<K extends string> {
  key: K | null;
  direction: SortDirection;
}

/** 同一列表头按 升序 → 降序 → 还原 循环。 */
export function cycleSort<K extends string>(
  current: SortState<K>,
  key: K,
): SortState<K> {
  if (current.key !== key) return { key, direction: 'asc' };
  if (current.direction === 'asc') return { key, direction: 'desc' };
  if (current.direction === 'desc') return { key: null, direction: null };
  return { key, direction: 'asc' };
}

export function compareSortValues(
  left: string | number,
  right: string | number,
): number {
  if (typeof left === 'number' && typeof right === 'number') return left - right;
  return String(left).localeCompare(String(right), 'zh-CN', { numeric: true });
}

/** 无排序时原样返回；有排序时稳定排序，值相同时保持原顺序。 */
export function sortItems<T, K extends string>(
  items: T[],
  sort: SortState<K>,
  accessors: Record<K, (item: T) => string | number>,
): T[] {
  if (sort.key === null || sort.direction === null) return items;
  const accessor = accessors[sort.key];
  const direction = sort.direction === 'asc' ? 1 : -1;
  return items
    .map((item, index) => ({ item, index }))
    .sort((left, right) => {
      const compared = compareSortValues(accessor(left.item), accessor(right.item));
      return compared === 0 ? left.index - right.index : compared * direction;
    })
    .map(({ item }) => item);
}