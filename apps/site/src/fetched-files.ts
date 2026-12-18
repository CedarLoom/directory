import type { ItemFiles } from './item/load-item.ts';

/**
 * The data files the build publishes under `base`, fetched with `request`; a file the site does not serve is
 * undefined, any other failed answer an error.
 */
export function fetchedFiles(base: string, request: (url: string) => Promise<Response>): ItemFiles {
  const read = async (path: string) => {
    const response = await request(`${base}data/${path}`);
    if (response.status === 404) return undefined;
    if (!response.ok) throw new Error(`data/${path} answered ${response.status}`);
    return response.json();
  };
  return {
    record: (kind, id) => read(`v1/records/${kind}/${id}.json`),
    history: (kind, id) => read(`v1/history/${kind}/${id}.json`),
    popularity: (ref) => read(`v1/popularity/${ref}.json`),
    links: (kind, id) => read(`site/items/${kind}/${id}.json`),
  };
}
