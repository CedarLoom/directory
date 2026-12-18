import { createIsomorphicFn } from '@tanstack/react-start';
import type { ItemFiles } from './item/load-item.ts';

/** The file `data/<path>` the build publishes, parsed; undefined when the data has no such file. */
async function fetchData(path: string) {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${path}`);
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error(`data/${path} answered ${response.status}`);
  return response.json();
}

const fetched: ItemFiles = {
  record: (kind, id) => fetchData(`v1/records/${kind}/${id}.json`),
  history: (kind, id) => fetchData(`v1/history/${kind}/${id}.json`),
  popularity: (ref) => fetchData(`v1/popularity/${ref}.json`),
  links: (kind, id) => fetchData(`site/items/${kind}/${id}.json`),
};

/**
 * The data files of the site: a page in the browser fetches the files the build publishes, so no route bundles the
 * data; the prerender and the stories read the build's own copy.
 */
export const dataFiles = createIsomorphicFn()
  .server(() => import('./data-glob.ts').then(({ globbed }) => globbed))
  .client(() => Promise.resolve(fetched));
