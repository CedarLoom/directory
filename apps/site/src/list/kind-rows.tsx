import { useEffect, useState, useSyncExternalStore } from 'react';
import { dataFiles } from '../data-files.ts';
import type { IndexFile, Kind, Row } from '../data-types.ts';
import { runMeta } from '../meta-data.ts';
import { isListedRow } from '../vocabulary.ts';
import { type ListPreview, listPreview } from './list-preview.ts';

// The rows of each kind this page has read, so a list opened again shows them at once.
const loaded = new Map<Kind, readonly Row[]>();
const reading = new Map<Kind, Promise<readonly Row[]>>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The listed rows of a kind, read once per page; a failed read is tried again on the next call. */
function kindRows(kind: Kind): Promise<readonly Row[]> {
  const started = reading.get(kind);
  if (started !== undefined) return started;
  const rows = dataFiles()
    .then((files) => files.slice(kind))
    .then((slice) => {
      if (slice === undefined) throw new Error(`The data has no ${kind} rows`);
      const items: readonly IndexFile['items'][number][] = slice.items;
      const listed = items.filter(isListedRow);
      loaded.set(kind, listed);
      for (const listener of listeners) listener();
      return listed;
    });
  reading.set(kind, rows);
  rows.catch(() => reading.delete(kind));
  return rows;
}

/** The list route's loader data: the first page of a kind's list, which the prerendered page shows. */
export async function loadKindList(kind: Kind): Promise<ListPreview> {
  return listPreview(await kindRows(kind), runMeta.runAt, import.meta.env.CODE_USES);
}

/**
 * All listed rows of a kind; undefined while the page hydrates and until they load, when the page shows the first page
 * of the loader data. A page that opens the list from another page has them from the loader.
 */
export function useKindRows(kind: Kind): readonly Row[] | undefined {
  const rows = useSyncExternalStore(
    subscribe,
    () => loaded.get(kind),
    () => undefined,
  );
  const [failure, setFailure] = useState<{ error: unknown }>();
  useEffect(() => {
    kindRows(kind).catch((error: unknown) => setFailure({ error }));
  }, [kind]);
  if (failure !== undefined) throw failure.error;
  return rows;
}
