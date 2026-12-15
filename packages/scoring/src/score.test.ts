import { marketplaceRecord, pluginRecord, rubricFile, skillRecord } from '@directory/contracts';
import { describe, expect, it } from 'vitest';
import marketplaceFixture from '../../contracts/fixtures/records/marketplace.json' with { type: 'json' };
import pluginFixture from '../../contracts/fixtures/records/plugin.json' with { type: 'json' };
import skillFixture from '../../contracts/fixtures/records/skill.json' with { type: 'json' };
import { currentRubric } from './rubrics.ts';
import { informationLabels, type Scorable, safetyFlags, score } from './score.ts';

// Reception of a skill: installs 3.02 + stars 6.62 + starsGained30d 1.39 = 11.03; of a plugin: stars 7.95 + 1.39.
const reception = { installs: 1000, stars: 1000, starsGained30d: 10 };
const withSignals = <T extends Scorable>(record: T, signals: Scorable['signals']): T => ({
  ...record,
  signals: { ...reception, ...signals, ...record.signals },
});

const marketplace = marketplaceRecord.parse(marketplaceFixture);
// Content of a plugin: readmeInstall 3 + componentWhenShare 3.5 + componentExampleShare 2 = 8.5 of 19.
const plugin = withSignals(pluginRecord.parse(pluginFixture), {
  readmeInstall: true,
  readmeUsage: false,
  componentWhenShare: 0.5,
  componentExampleShare: 0.4,
});
// Content of a skill: whenToUse 6 + exampleBlocks 3 + stepCount 5 + limits 3 = 17 of 23.
const skill = withSignals(skillRecord.parse(skillFixture), {
  whenToUse: true,
  exampleBlocks: 1,
  stepCount: 3,
  progressiveDisclosure: false,
  limits: true,
});

// The fixtures were pushed on 2026-10-30T08:15:00Z; the 90-day step ends at the end of 2027-01-29.
const now = '2026-11-17';

function scored(record: Scorable, at = now) {
  return score(record, currentRubric(record.kind), at);
}

describe('total at a fixed run date', () => {
  it.each([
    ['skill', skill, 80.26],
    ['plugin', plugin, 77.04],
    ['marketplace', marketplace, 75],
  ])('%s', (_kind, record, total) => expect(scored(record).total).toBe(total));
});

describe('no token-cost points and no content points read from the body without a body, so an empty item scores below the same item with one', () => {
  it.each([
    ['skill', { ...skill, signals: { ...skill.signals, bodyLines: 0, bodyTokens: 0 } }, skill, [63.03, 80.26]],
    [
      'plugin',
      {
        ...plugin,
        signals: { ...plugin.signals, alwaysOnComponents: 0, hasComponents: false, instructionsRead: false },
      },
      plugin,
      [67.04, 77.04],
    ],
  ] satisfies [string, Scorable, Scorable, number[]][])('%s', (_kind, empty, full, totals) =>
    expect([scored(empty).total, scored(full).total]).toEqual(totals),
  );
});

it('names the gate that gives a signal of an empty item no points', () =>
  expect(
    scored({ ...plugin, signals: { ...plugin.signals, hasComponents: false } }).parts.find(
      ({ signal }) => signal === 'alwaysOnComponents',
    ),
  ).toEqual({ signal: 'alwaysOnComponents', points: 0, max: 7, closedGate: 'hasComponents' }));

it('gives each signal its points', () =>
  expect(scored(skill).parts).toEqual([
    { signal: 'installs', points: 3.02, max: 10 },
    { signal: 'stars', points: 6.62, max: 10 },
    { signal: 'starsGained30d', points: 1.39, max: 4 },
    { signal: 'itemAge', points: 6, max: 6 },
    { signal: 'recentCommits', points: 3, max: 3 },
    { signal: 'release', points: 3, max: 3 },
    { signal: 'license', points: 5, max: 5 },
    { signal: 'nameValid', points: 2, max: 2 },
    { signal: 'descriptionLength', points: 2, max: 2 },
    { signal: 'bodyLines', points: 2, max: 2 },
    { signal: 'listingTokens', points: 0.8, max: 1 },
    { signal: 'bodyTokens', points: 1.84, max: 2 },
    { signal: 'readMinutes', points: 0.92, max: 1 },
    { signal: 'toolClasses', points: 0.67, max: 1 },
    { signal: 'safety', points: 25, max: 25 },
    { signal: 'whenToUse', points: 6, max: 6 },
    { signal: 'exampleBlocks', points: 3, max: 6 },
    { signal: 'stepCount', points: 5, max: 5 },
    { signal: 'progressiveDisclosure', points: 0, max: 3 },
    { signal: 'limits', points: 3, max: 3 },
  ]));

const skillPart = (signals: Record<string, number>, id: string) =>
  scored({ ...skill, signals: { ...skill.signals, ...signals } }).parts.find(({ signal }) => signal === id)?.points;

it('scales stars, installs and the 30-day star gain logarithmically', () =>
  expect([
    [10, 100, 10000].map((stars) => skillPart({ stars }, 'stars')),
    [100, 10000, 200000].map((installs) => skillPart({ installs }, 'installs')),
    [0, 100, 1000].map((starsGained30d) => skillPart({ starsGained30d }, 'starsGained30d')),
  ]).toEqual([
    [0, 3.25, 10],
    [0, 6.05, 10],
    [0, 2.67, 4],
  ]));

it('gives byte-identical output for two runs with the same run date', () =>
  expect(JSON.stringify(scored(plugin))).toBe(JSON.stringify(scored(structuredClone(plugin)))));

it('gives a byte-identical score at a later run date that crosses no age step', () =>
  expect(JSON.stringify(scored(skill, '2027-01-29'))).toBe(JSON.stringify(scored(skill))));

const itemAge = (record: Scorable, at = now) => scored(record, at).parts.find(({ signal }) => signal === 'itemAge');

it('lowers the item-age points once the age crosses the 90-day step', () =>
  expect(itemAge(skill, '2027-01-30')).toEqual({ signal: 'itemAge', points: 4.5, max: 6 }));

it("reads the item's own last commit before the repository push", () =>
  // 320 days before the run date: within the 365-day step.
  expect(itemAge({ ...skill, itemLastCommit: '2026-01-01' })).toEqual({ signal: 'itemAge', points: 3, max: 6 }));

it('reads the repository push when it is earlier than a last commit dated in the future', () =>
  // Pushed 2024-01-01, over two years before the run date: past every step.
  expect(
    itemAge({
      ...skill,
      itemLastCommit: '2099-01-01',
      maintenance: { pushedAt: '2024-01-01T00:00:00Z', recentCommits: 'none', archived: false },
    }),
  ).toEqual({ signal: 'itemAge', points: 0, max: 6 }));

it('gives an archived item no maintenance points', () =>
  expect(
    scored({ ...skill, maintenance: { pushedAt: '2026-10-30T08:15:00Z', recentCommits: '5+', archived: true } }).total,
  ).toBe(68.26));

it('gives half the license points to a license no SPDX id names', () =>
  expect(scored({ ...skill, license: { source: 'github-detected', class: 'none' } }).total).toBe(77.76));

it('gives no license points to a license the item withholds', () =>
  expect(scored({ ...skill, license: { source: 'frontmatter', class: 'none', withheld: true } }).total).toBe(75.26));

it('gives no license points to an item that states no license', () =>
  expect(scored({ ...skill, license: { class: 'none' } }).total).toBe(75.26));

// A rubric of one signal worth 100 points, so the signal's points are its share of the scale in percent.
const oneSignal = (scale: unknown, highStakes?: unknown) =>
  rubricFile.parse({
    schemaVersion: highStakes === undefined ? 2 : 3,
    kind: 'skill',
    version: '0.0.0',
    signals: [{ id: 'value', group: 'quality', max: 100, scale }],
    flagPenalties: [],
    ...(highStakes === undefined ? {} : { highStakes }),
  });
const bare: Scorable = { kind: 'skill', license: { class: 'none' }, signals: {}, flags: [] };
const points = (scale: unknown, record: Partial<Scorable>) =>
  score({ ...bare, ...record }, oneSignal(scale), now).parts[0]?.points;

it('gives no maintenance points without maintenance data', () =>
  expect([
    points({ type: 'push-age', steps: [{ days: 90, share: 1 }] }, {}),
    points({ type: 'recent-commits', levels: { none: 1, '1-4': 1, '5+': 1 } }, {}),
  ]).toEqual([0, 0]));

it('scales a log signal between log10(zero + 1) and log10(full + 1)', () =>
  // log10(3 + 1) / log10(9 + 1).
  expect(points({ type: 'log', zero: 0, full: 9 }, { signals: { value: 3 } })).toBe(60.21));

describe('gives the full points of a within scale', () => {
  it.each([
    ['at its min', { type: 'within', min: 10, max: 20 }, 10],
    ['at its max', { type: 'within', min: 10, max: 20 }, 20],
    ['above its min without a max', { type: 'within', min: 10 }, 1e9],
  ])('%s', (_case, scale, value) => expect(points(scale, { signals: { value } })).toBe(100));
});

it('caps a high-stakes record with any one of the broad access flags', () => {
  const rubric = oneSignal(
    { type: 'present' },
    {
      flag: 'high-stakes',
      maxTotal: 74,
      proof: 'value',
      broadAccess: ['allowed-tools-unrestricted-bash', 'scripts-present'],
    },
  );
  expect(
    score({ ...bare, signals: { value: true }, flags: ['high-stakes', 'scripts-present'] }, rubric, now).total,
  ).toBe(74);
});

it('names the rubric it scored with', () =>
  expect(score({ ...bare, signals: { value: true } }, oneSignal({ type: 'present' }), now).rubric).toEqual({
    kind: 'skill',
    version: '0.0.0',
  }));

it('refuses a run date that is not a date', () =>
  expect(() => scored(skill, 'not-a-date')).toThrow('Not a run date: not-a-date'));

it('takes points off for a risk flag or a file defect, not for a declared capability', () =>
  expect([
    scored({ ...plugin, flags: ['hook-shell-command', 'hook-session-start', 'unpinned-source'] }).total,
    scored({ ...skill, flags: ['scripts-present', 'retired-model'] }).total,
  ]).toEqual([67.04, 75.26]));

it('splits the flags into safety flags, which cost points, and information labels, which cost none', () => {
  const rubric: Parameters<typeof safetyFlags>[1] = {
    flagPenalties: [
      { flag: 'unpinned-source', points: 10 },
      { flag: 'mcp-remote', points: 0 },
      { flag: 'listed-official-marketplace', points: -10 },
    ],
  };
  const flags = ['unpinned-source', 'mcp-remote', 'listed-official-marketplace', 'scripts-present'] as const;
  expect([safetyFlags(flags, rubric), informationLabels(flags, rubric), informationLabels(flags, undefined)]).toEqual([
    ['unpinned-source'],
    ['mcp-remote', 'listed-official-marketplace', 'scripts-present'],
    ['unpinned-source', 'mcp-remote', 'listed-official-marketplace', 'scripts-present'],
  ]);
});

describe('a high-stakes skill reaches the high band only with shipped tests and no unrestricted Bash', () => {
  const database: Scorable = { ...skill, flags: ['high-stakes'] };
  const tested = { ...database.signals, testsShipped: true };
  it.each([
    ['without tests', database, 74],
    ['with tests', { ...database, signals: tested }, 80.26],
    [
      'with tests and unrestricted Bash',
      { ...database, signals: tested, flags: ['high-stakes', 'allowed-tools-unrestricted-bash'] },
      74,
    ],
    [
      'below the cap, archived',
      { ...database, maintenance: { pushedAt: '2026-10-30T08:15:00Z', recentCommits: '5+', archived: true } },
      68.26,
    ],
  ] satisfies [string, Scorable, number][])('%s', (_case, record, total) => expect(scored(record).total).toBe(total));
});

it('gives the official listing its points as a signal', () =>
  expect(scored({ ...plugin, signals: { ...plugin.signals, listedOfficialMarketplace: true } }).total).toBe(82.04));

it('refuses a record that lacks a signal of its rubric', () =>
  expect(() => scored({ ...plugin, signals: { release: true } })).toThrow('The plugin record has no signal stars'));

it('refuses a number signal that is not finite', () =>
  expect(() => scored({ ...skill, signals: { ...skill.signals, bodyTokens: Number.NaN } })).toThrow(
    'Signal bodyTokens is not a finite number',
  ));

it('refuses a rubric of another kind', () =>
  expect(() => score(skill, currentRubric('plugin'), now)).toThrow('A plugin rubric cannot score a skill record'));

describe('scores the model-judged criteria apart from the total', () => {
  const answers = {
    currentPractice: { answer: 'yes' },
    consistent: { answer: 'partly' },
    earnsContext: { answer: 'no' },
    distinctUse: { answer: 'yes' },
  } as const;
  const audit = { model: 'claude-haiku-5-5', answers };

  it('of an audit by the model of the rubric', () =>
    expect(scored({ ...skill, audit })).toMatchObject({
      total: 80.26,
      judged: {
        model: 'claude-haiku-5-5',
        total: 62.5,
        parts: [
          { criterion: 'currentPractice', points: 25, max: 25 },
          { criterion: 'consistent', points: 12.5, max: 25 },
          { criterion: 'earnsContext', points: 0, max: 25 },
          { criterion: 'distinctUse', points: 25, max: 25 },
        ],
      },
    }));

  it('and not of another model', () =>
    expect(scored({ ...skill, audit: { ...audit, model: 'claude-sonnet-5-5' } }).judged).toBeUndefined());
});
