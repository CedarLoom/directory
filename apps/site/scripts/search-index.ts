import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { close, createIndex } from 'pagefind';

// The CedarLoom hub merges this index into its search and opens every page of it at each build, so the item pages, a few thousand, stay out.
const pages = ['', 'method/', 'for-agents/', 'check/'];
const client = join(import.meta.dirname, '../dist/client');

function failOn(errors: readonly string[]): void {
  if (errors.length > 0) throw new Error(errors.join('\n'));
}

const { index, errors } = await createIndex({ rootSelector: 'main' });
failOn(errors);
if (index === undefined) throw new Error('Pagefind created no index');
const added = await Promise.all(
  pages.map((page) =>
    index.addHTMLFile({ url: `/${page}`, content: readFileSync(join(client, page, 'index.html'), 'utf8') }),
  ),
);
failOn(added.flatMap((file) => file.errors));
failOn((await index.writeFiles({ outputPath: join(client, 'pagefind') })).errors);
await close();
console.log(`Pagefind indexed ${pages.length} pages`);
