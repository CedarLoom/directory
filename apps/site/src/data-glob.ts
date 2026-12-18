// Lazy globs, which only the prerender and the stories load: one module per file, read on demand.
const files = import.meta.glob(
  [
    '/data/v1/records/{skill,plugin}/*.json',
    '/data/v1/history/{skill,plugin}/*.json',
    '/data/v1/popularity/*.json',
    '/data/site/items/{skill,plugin}/*.json',
  ],
  { import: 'default' },
);

/** The file `data/<path>` of the build's data folder, parsed; undefined when the data has no such file. */
export function readDataFile(path: string): Promise<unknown> {
  return files[`/data/${path}`]?.() ?? Promise.resolve(undefined);
}
