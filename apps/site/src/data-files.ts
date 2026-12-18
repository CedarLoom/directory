import { createIsomorphicFn } from '@tanstack/react-start';

/**
 * A file of the site's data folder, `data/<path>`, parsed; undefined when the data has no such file. A page in the
 * browser fetches the file the build publishes, so no route bundles the data; the prerender and the stories read the
 * build's own copy.
 */
export const readData = createIsomorphicFn()
  .server((path: string): Promise<unknown> => import('./data-glob.ts').then(({ readDataFile }) => readDataFile(path)))
  .client(async (path: string): Promise<unknown> => {
    const response = await fetch(`${import.meta.env.BASE_URL}data/${path}`);
    if (response.status === 404) return undefined;
    if (!response.ok) throw new Error(`data/${path} answered ${response.status}`);
    return response.json();
  });
