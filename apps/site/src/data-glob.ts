import { dataFilesAt } from './data-paths.ts';

// Lazy globs, which only the prerender and the stories load: one module per file, read on demand.
const files = import.meta.glob(
  [
    '/data/v1/records/{skill,plugin,extension}/*.json',
    '/data/v1/history/{skill,plugin,extension}/*.json',
    '/data/v1/popularity/*.json',
    '/data/v1/kinds/{skill,plugin,extension}.json',
    '/data/site/items/{skill,plugin,extension}/*.json',
  ],
  { import: 'default' },
);

/** The data files of the build's own data folder. */
export const globbed = dataFilesAt((path) => files[`/data/${path}`]?.() ?? Promise.resolve(undefined));
