import { describe, expect, it } from 'vitest';
import type { Row, SkillInstalls } from './data-types.ts';
import { choiceCounts, filterRows, maintenanceOf } from './filter-rows.ts';
import { defaultSearch } from './list-search.ts';

const runAt = '2026-11-16T04:00:00Z';

type PluginRow = Extract<Row, { kind: 'plugin' }>;

function row(id: string, overrides: Partial<Omit<PluginRow, 'kind'>>): PluginRow {
  return {
    id,
    kind: 'plugin',
    name: id,
    owner: 'example-org',
    score: 50,
    stars: 100,
    starsGained30d: 10,
    licenseClass: 'permissive',
    fit: 'overlaps',
    listedOfficial: false,
    pushedAt: '2026-11-09T08:15:00Z',
    archived: false,
    flagCount: 0,
    tags: ['review'],
    ...overrides,
  };
}

function skillRow(id: string, stats: SkillInstalls = {}): Row {
  return { ...row(id, {}), kind: 'skill', fit: 'overlaps', ...stats };
}

const rows = [
  row('few-stars', { stars: 8, starsGained30d: 1 }),
  row('mid-stars', { stars: 412, starsGained30d: 37 }),
  row('many-stars', { stars: 5210, starsGained30d: 1480 }),
  row('no-stars', { stars: undefined, starsGained30d: undefined }),
  row('losing-stars', { stars: 340, starsGained30d: -12 }),
];

const codeUses = { 'plugin/few-stars': 'runs-code', 'plugin/mid-stars': 'no-code-found' } as const;

function ids(filters: Partial<typeof defaultSearch>): string[] {
  return filterRows(rows, { ...defaultSearch, ...filters }, runAt, codeUses).map((match) => match.id);
}

describe('filterRows', () => {
  it('keeps every row without a filter', () => {
    expect(ids({})).toEqual(['few-stars', 'mid-stars', 'many-stars', 'no-stars', 'losing-stars']);
  });

  it('keeps the rows inside an inclusive star range and drops rows without stars', () => {
    expect(ids({ starsMin: 340, starsMax: 412 })).toEqual(['mid-stars', 'losing-stars']);
  });

  it('keeps the rows that gained at least the minimum and drops a gain that is not measured', () => {
    expect(ids({ gainMin: 0 })).toEqual(['few-stars', 'mid-stars', 'many-stars']);
  });

  it('matches a search word found only in the summary and nothing for a word found nowhere', () => {
    const summarized = [row('reader', { summary: 'Extracts the text and tables of PDF files.' }), row('plain', {})];
    const search = (q: string) => filterRows(summarized, { ...defaultSearch, q }, runAt, {}).map((match) => match.id);
    expect(search('pdf')).toEqual(['reader']);
    expect(search('spreadsheet')).toEqual([]);
  });

  it('matches when each search word is in some field, the repository included', () => {
    const listed = [row('code-review', { repo: 'claude-plugins-official' }), row('lint', { repo: 'tools' })];
    const search = (q: string) => filterRows(listed, { ...defaultSearch, q }, runAt, {}).map((match) => match.id);
    expect(search('official  review')).toEqual(['code-review']);
    expect(search('example-org/tools')).toEqual(['lint']);
    expect(search('official lint')).toEqual([]);
  });

  it('keeps the rows of a chosen code use and drops rows without one', () => {
    expect(ids({ code: ['no-code-found'] })).toEqual(['mid-stars']);
    expect(ids({ code: ['runs-code', 'no-code-found'] })).toEqual(['few-stars', 'mid-stars']);
  });

  it('keeps the rows that work in any chosen agent and drops rows without agents', () => {
    const listed = [
      row('both', { agents: ['claude-code', 'codex'] }),
      row('claude', { agents: ['claude-code'] }),
      row('open', { agents: ['claude-code', 'opencode'] }),
      row('unread', {}),
    ];
    const agents = (agent: (typeof defaultSearch)['agent']) =>
      filterRows(listed, { ...defaultSearch, agent }, runAt, {}).map((match) => match.id);
    expect(agents(['codex'])).toEqual(['both']);
    expect(agents(['codex', 'opencode'])).toEqual(['both', 'open']);
    expect(agents([])).toEqual(['both', 'claude', 'open', 'unread']);
  });
});

describe('filterRows skill boards', () => {
  it('filters skills by skills.sh board and leaves non-skill rows unfiltered by board', () => {
    const skills = [
      skillRow('all-only', { installs: 100 }),
      skillRow('trend-only', { installs24h: 25 }),
      skillRow('hot-only', { hotChange24h: 12, hotRank: 1 }),
      skillRow('plain'),
    ];
    const skillIds = (board: typeof defaultSearch.board) =>
      filterRows(skills, { ...defaultSearch, board }, runAt, {}).map((match) => match.id);
    expect({
      all: skillIds('all'),
      allTime: skillIds('all-time'),
      trending: skillIds('trending'),
      hot: skillIds('hot'),
      pluginsIgnored: ids({ board: 'hot' }),
    }).toEqual({
      all: ['all-only', 'trend-only', 'hot-only', 'plain'],
      allTime: ['all-only'],
      trending: ['trend-only'],
      hot: ['hot-only'],
      pluginsIgnored: ['few-stars', 'mid-stars', 'many-stars', 'no-stars', 'losing-stars'],
    });
  });
});

describe('maintenanceOf', () => {
  it('counts a push exactly 90 days before the run as active and one a second earlier as inactive', () => {
    expect(maintenanceOf(row('edge', { pushedAt: '2026-08-18T04:00:00Z' }), runAt)).toBe('active');
    expect(maintenanceOf(row('edge', { pushedAt: '2026-08-18T03:59:59Z' }), runAt)).toBe('inactive');
  });
});

describe('filterRows by category and maker', () => {
  it("keeps the rows of a chosen category and drops rows without one, and only the makers' rows when asked", () => {
    const own = [
      row('cedarloom', { category: 'workflow', fromMakers: true }),
      row('cswap', { category: 'accounts-usage', fromMakers: true }),
      row('lint', {}),
    ];
    const search = (filters: Partial<typeof defaultSearch>) =>
      filterRows(own, { ...defaultSearch, ...filters }, runAt, {}).map((match) => match.id);
    expect(search({ category: ['workflow'] })).toEqual(['cedarloom']);
    expect(search({ category: ['workflow', 'accounts-usage'] })).toEqual(['cedarloom', 'cswap']);
    expect(search({ makers: true })).toEqual(['cedarloom', 'cswap']);
  });
});

describe('choiceCounts', () => {
  it('counts for each option the rows the other filters keep, whatever is chosen in its own choice', () => {
    const own = [
      row('cedarloom', { category: 'workflow', agents: ['claude-code', 'codex'] }),
      row('orca', { category: 'workflow', agents: ['orca'] }),
      row('brain', { category: 'memory-notes', agents: ['claude-code'] }),
    ];
    const counts = choiceCounts(own, { ...defaultSearch, category: ['workflow'], agent: ['claude-code'] }, runAt, {});
    expect([...counts.category].filter(([, count]) => count > 0)).toEqual([
      ['workflow', 1],
      ['memory-notes', 1],
    ]);
    expect([...counts.agent].filter(([, count]) => count > 0)).toEqual([
      ['claude-code', 1],
      ['codex', 1],
      ['orca', 1],
    ]);
  });
});
