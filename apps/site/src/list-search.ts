import { z } from 'zod';
import type { Category, CodeUse, CodingAgent, Kind, LicenseClass, Maintenance } from './data-types.ts';
import { categories, codeUses, codingAgents, licenseClasses, maintenanceStates } from './vocabulary.ts';

// The page policy allows no eval, and zod's `new Function` probe would be reported as a violation.
z.config({ jitless: true });

export const skillBoards = ['all', 'all-time', 'trending', 'hot'] as const;
export type SkillBoard = (typeof skillBoards)[number];

/** Default sort applied when switching to a skill board view. */
export const boardDefaultSort: Readonly<Record<SkillBoard, string>> = {
  all: 'score.desc',
  'all-time': 'installs.desc',
  trending: 'installs24h.desc',
  hot: 'hotRank.asc',
};

/** Sort fields available only on the Skills list. */
const skillSortIds = ['installs', 'installs24h', 'hotRank'] as const;

const sortIds = [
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
  ...skillSortIds,
] as const;
export type SortId = (typeof sortIds)[number];

/** The field of a sort parameter such as `stars.desc`. */
export function sortField(sort: string): SortId {
  const id = sortIds.find((candidate) => sort === `${candidate}.asc` || sort === `${candidate}.desc`);
  if (id === undefined) throw new Error(`Not a sort: ${sort}`);
  return id;
}

/** The items one page of a list shows. */
export const pageSize = 50;

/** The longest search text the list accepts. */
export const maxQueryLength = 200;

export const defaultSearch = {
  q: '',
  board: 'all' as SkillBoard,
  tag: '',
  category: [] as Category[],
  agent: [] as CodingAgent[],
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
  makers: false,
  sort: 'score.desc',
  page: 1,
};

/** A field that falls back to its default on an invalid value, so an old or edited link still opens. */
function field<T extends z.ZodType>(schema: T, fallback: Exclude<z.output<T>, undefined>) {
  return schema.optional().default(fallback).catch(fallback);
}

function bound(schema: z.ZodNumber) {
  return schema.optional().catch(undefined);
}

/** The list route's search parameters: the whole list state, so a reload or a shared link restores it. */
export const listSearch = z.object({
  q: field(z.string().max(maxQueryLength), defaultSearch.q),
  board: field(z.enum(skillBoards), defaultSearch.board),
  tag: field(z.string().max(64), defaultSearch.tag),
  category: field(z.array(z.enum(categories)), defaultSearch.category),
  agent: field(z.array(z.enum(codingAgents)), defaultSearch.agent),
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
  makers: field(z.boolean(), defaultSearch.makers),
  sort: field(z.string().regex(new RegExp(`^(?:${sortIds.join('|')})\\.(?:asc|desc)$`)), defaultSearch.sort),
  page: field(z.int().min(1), defaultSearch.page),
});

export type ListSearch = z.output<typeof listSearch>;
export type ListFilters = Omit<ListSearch, 'sort' | 'page'>;

// Extensions have no score and name no agents, so their list drops the score and agent controls.
const skillSortSet: ReadonlySet<string> = new Set(skillSortIds);

/** The sorts a list of kind offers: the skills.sh ones on the Skills list only, and score on a scored kind only. */
export function kindSortIds(kind: Kind | undefined): readonly SortId[] {
  return sortIds.filter(
    (id) => (kind === 'skill' || !skillSortSet.has(id)) && (kind !== 'extension' || id !== 'score'),
  );
}

/** The sort a list of kind shows for sort: one it does not offer falls back to score, or to name on a list of extensions. */
export function kindSort(sort: string, kind: Kind | undefined): string {
  if (kindSortIds(kind).includes(sortField(sort))) return sort;
  return kind === 'extension' ? 'name.asc' : 'score.desc';
}

/** The filters a list of kind applies: the skill board on the Skills list only, and no score or agent on extensions. */
export function kindFilters(filters: ListFilters, kind: Kind | undefined): ListFilters {
  const board: SkillBoard = kind === 'skill' ? filters.board : 'all';
  if (kind !== 'extension') return { ...filters, board };
  return { ...filters, board, scoreMin: undefined, scoreMax: undefined, agent: [] };
}
