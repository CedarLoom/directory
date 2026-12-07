import { z } from 'zod';
import type { CodeUse, LicenseClass, Maintenance } from './data-types.ts';
import { codeUses, licenseClasses, maintenanceStates } from './vocabulary.ts';

// The page policy allows no eval, and zod's `new Function` probe would be reported as a violation.
z.config({ jitless: true });

export const columnIds = [
  'score',
  'name',
  'repository',
  'kind',
  'licenseClass',
  'pushedAt',
  'listedOfficial',
  'flagCount',
  'stars',
  'starsGained30d',
] as const;
export type ColumnId = (typeof columnIds)[number];

export const defaultSearch = {
  q: '',
  tag: '',
  license: [] as LicenseClass[],
  maintenance: [] as Maintenance[],
  code: [] as CodeUse[],
  scoreMin: undefined as number | undefined,
  scoreMax: undefined as number | undefined,
  starsMin: undefined as number | undefined,
  starsMax: undefined as number | undefined,
  gainMin: undefined as number | undefined,
  noFlags: false,
  official: false,
  sort: 'score.desc',
  cols: [
    'score',
    'name',
    'repository',
    'kind',
    'licenseClass',
    'pushedAt',
    'listedOfficial',
    'flagCount',
  ] as ColumnId[],
  page: 1,
};

/** A field that falls back to its default on an invalid value, so an old or edited link still opens. */
function field<T extends z.ZodType>(schema: T, fallback: Exclude<z.output<T>, undefined>) {
  return schema.optional().default(fallback).catch(fallback);
}

function bound(schema: z.ZodNumber) {
  return schema.optional().catch(undefined);
}

/** The list route's search parameters: the whole table state, so a reload or a shared link restores it. */
export const listSearch = z.object({
  q: field(z.string().max(200), defaultSearch.q),
  tag: field(z.string().max(64), defaultSearch.tag),
  license: field(z.array(z.enum(licenseClasses)), defaultSearch.license),
  maintenance: field(z.array(z.enum(maintenanceStates)), defaultSearch.maintenance),
  code: field(z.array(z.enum(codeUses)), defaultSearch.code),
  scoreMin: bound(z.number().min(0).max(100)),
  scoreMax: bound(z.number().min(0).max(100)),
  starsMin: bound(z.int().min(0)),
  starsMax: bound(z.int().min(0)),
  gainMin: bound(z.int()),
  noFlags: field(z.boolean(), defaultSearch.noFlags),
  official: field(z.boolean(), defaultSearch.official),
  sort: field(z.string().regex(new RegExp(`^(?:${columnIds.join('|')})\\.(?:asc|desc)$`)), defaultSearch.sort),
  cols: field(z.array(z.enum(columnIds)).min(1), defaultSearch.cols),
  page: field(z.int().min(1), defaultSearch.page),
});

export type ListSearch = z.output<typeof listSearch>;
export type ListFilters = Omit<ListSearch, 'sort' | 'cols' | 'page'>;
