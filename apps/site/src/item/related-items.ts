import type { Kind, Row } from '../data-types.ts';

export interface RelatedItem {
  readonly kind: Kind;
  readonly id: string;
  readonly name: string;
}

const shownRelated = 8;

/** Up to 8 other items that share the most tags with the item, then the higher score, then the name; none without a shared tag. */
export function relatedItems(rows: readonly Row[], item: Pick<Row, 'kind' | 'id' | 'tags'>): RelatedItem[] {
  const tags = new Set(item.tags);
  return (
    rows
      .filter((row) => row.kind !== item.kind || row.id !== item.id)
      // The data contracts do not rule out repeated tags, which would count a tag twice.
      .map((row) => ({ row, shared: [...new Set(row.tags)].filter((tag) => tags.has(tag)).length }))
      .filter(({ shared }) => shared > 0)
      .toSorted(
        (a, b) =>
          b.shared - a.shared ||
          (b.row.score ?? -1) - (a.row.score ?? -1) ||
          a.row.name.localeCompare(b.row.name, 'en') ||
          a.row.id.localeCompare(b.row.id, 'en'),
      )
      .slice(0, shownRelated)
      .map(({ row: { kind, id, name } }) => ({ kind, id, name }))
  );
}

/** The related items of each listed item with any, by `kind/id`, selected once per build. */
export function relatedByItem(rows: readonly Row[]): Record<string, RelatedItem[]> {
  const byItem: Record<string, RelatedItem[]> = {};
  for (const row of rows) {
    const related = relatedItems(rows, row);
    if (related.length > 0) byItem[`${row.kind}/${row.id}`] = related;
  }
  return byItem;
}
