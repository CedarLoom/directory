import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { ItemRecord, Row } from '../src/data-types.ts';
import type { ItemLinks } from '../src/item/load-item.ts';
import { relatedByItem } from '../src/item/related-items.ts';

/**
 * Writes the related items of each listed item, and the plugin of a skill whose plugin has a record, to
 * `<data>/site/items/<kind>/<id>.json`, which its page reads with its own data; removes the files of an earlier build
 * first. `records` holds the record of each row, in the same order.
 */
export function writeItemLinks(
  data: string,
  rows: readonly Row[],
  records: readonly Pick<ItemRecord, 'kind' | 'id' | 'container'>[],
): void {
  const folder = join(data, 'site/items');
  rmSync(folder, { recursive: true, force: true });
  const related = relatedByItem(rows);
  for (const record of records) {
    const key = `${record.kind}/${record.id}`;
    const { container } = record;
    const plugin =
      record.kind === 'skill' &&
      container !== undefined &&
      existsSync(join(data, `v1/records/plugin/${container}.json`))
        ? container
        : undefined;
    const links: ItemLinks = {
      ...(related[key] === undefined ? {} : { related: related[key] }),
      ...(plugin === undefined ? {} : { plugin }),
    };
    if (Object.keys(links).length === 0) continue;
    const file = join(folder, `${key}.json`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(links));
  }
}
