import type { ItemFiles } from './item/load-item.ts';

/** A parsed data file, which the build checked against its data contract; undefined when the data has no such file. */
type Parsed = ReturnType<Response['json']>;

/** The data files of an item, each read with `read` from its path in the site's data folder. */
export function itemFiles(read: (path: string) => Parsed): ItemFiles {
  return {
    record: (kind, id) => read(`v1/records/${kind}/${id}.json`),
    history: (kind, id) => read(`v1/history/${kind}/${id}.json`),
    popularity: (ref) => read(`v1/popularity/${ref}.json`),
    links: (kind, id) => read(`site/items/${kind}/${id}.json`),
  };
}

/**
 * Reads the data files the build publishes under `base` with `request`: a file the site does not serve is undefined,
 * any other failed answer an error.
 */
export function fetchData(base: string, request: (url: string) => Promise<Response>): (path: string) => Parsed {
  return async (path) => {
    const response = await request(`${base}data/${path}`);
    if (response.status === 404) return undefined;
    if (!response.ok) throw new Error(`data/${path} answered ${response.status}`);
    return response.json();
  };
}
