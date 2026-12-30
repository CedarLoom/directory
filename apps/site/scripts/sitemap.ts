import { readdirSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { siteAddress } from './site-address.ts';

// Each page a reader can open is the index.html of its folder; the build writes no other one. No path holds a character
// that XML escapes, as an item id allows only letters, digits and `._-`.
const client = join(import.meta.dirname, '../dist/client');
const pages = readdirSync(client, { recursive: true, encoding: 'utf8' })
  .map((path) => `/${path.split(sep).join('/')}`)
  .filter((path) => path.endsWith('/index.html'))
  .map((path) => `${siteAddress}${path.slice(1, -'index.html'.length)}`)
  .toSorted();
if (pages.length === 0) throw new Error(`No pages in ${client}`);
const sitemap = [
  '<?xml version="1.0" encoding="utf-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...pages.map((page) => `<url><loc>${page}</loc></url>`),
  '</urlset>',
  '',
].join('\n');
writeFileSync(join(client, 'sitemap.xml'), sitemap);
console.log(`Sitemap written with ${pages.length} pages`);
