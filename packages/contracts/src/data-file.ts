import type { z } from 'zod';
import { auditRunFile } from './audit-run.ts';
import { departuresFile } from './departures.ts';
import { itemId, recordKind, tag, v1Kind } from './fields.ts';
import { historyFile } from './history.ts';
import { extensionRecord, marketplaceRecord, pluginRecord, skillRecord } from './item.ts';
import { indexFile } from './listing.ts';
import { metaFile } from './meta.ts';
import { popularityFile } from './popularity.ts';

/** The record contract of each kind. */
export const recordContracts = {
  marketplace: marketplaceRecord,
  plugin: pluginRecord,
  skill: skillRecord,
  extension: extensionRecord,
} as const;

const layoutPath = /^(?:(records|history)\/([^/]+)|popularity)\/([^/]+)\.json$/;
const slicePath = /^(kinds|tags)\/([^/]+)\.json$/;

/**
 * A slice of the index, `kinds/<kind>.json` or `tags/<tag>.json`: the rows of `index.json` of that kind or with that tag;
 * the slice of a kind the Directory no longer writes records of too, so that publish removes it.
 */
export function isIndexSlice(path: string): boolean {
  const [, folder, name] = slicePath.exec(path) ?? [];
  if (folder === undefined) return false;
  return (folder === 'kinds' ? v1Kind.or(recordKind) : tag).safeParse(name).success;
}

/**
 * A record of a kind the Directory no longer writes records of, which the published data holds until a run removes it;
 * it has no contract.
 */
export function isDroppedRecord(path: string): boolean {
  const [, folder, folderKind, id] = layoutPath.exec(path) ?? [];
  const dropped = v1Kind.safeParse(folderKind).success && !recordKind.safeParse(folderKind).success;
  return folder === 'records' && dropped && itemId.safeParse(id).success;
}

/** The contract of a record, history or popularity file by its path; undefined for a path outside the layout. */
function itemFileContract(path: string): z.ZodType | undefined {
  const [, folder, folderKind, id] = layoutPath.exec(path) ?? [];
  if (!itemId.safeParse(id).success) return undefined;
  if (folder === undefined) return popularityFile;
  // A history of a kind the Directory no longer writes records of stays while publish keeps it.
  if (folder === 'history') return v1Kind.safeParse(folderKind).success ? historyFile : undefined;
  const parsed = recordKind.safeParse(folderKind);
  return parsed.success ? recordContracts[parsed.data] : undefined;
}

/**
 * The contract of a file of the data folder by its path relative to the folder, such as `records/<kind>/<id>.json`;
 * undefined for a path outside the layout.
 */
export function dataFileContract(path: string): z.ZodType | undefined {
  if (path === 'index.json' || isIndexSlice(path)) return indexFile;
  if (path === 'meta.json') return metaFile;
  if (path === 'departures.json') return departuresFile;
  if (path === 'audit-run.json') return auditRunFile;
  return itemFileContract(path);
}
