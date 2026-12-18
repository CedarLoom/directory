import { createIsomorphicFn } from '@tanstack/react-start';
import { dataFilesAt, fetchData } from './data-paths.ts';

/**
 * The data files of the site: a page in the browser fetches the files the build publishes, so no route bundles the
 * data; the prerender and the stories read the build's own copy.
 */
export const dataFiles = createIsomorphicFn()
  .server(() => import('./data-glob.ts').then(({ globbed }) => globbed))
  .client(() => Promise.resolve(dataFilesAt(fetchData(import.meta.env.BASE_URL, (url) => fetch(url)))));
