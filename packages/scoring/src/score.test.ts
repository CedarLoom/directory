import {
  agentRecord,
  hookRecord,
  marketplaceRecord,
  mcpServerRecord,
  outputStyleRecord,
  pluginRecord,
  skillRecord,
} from '@directory/contracts';
import { describe, expect, it } from 'vitest';
import agentFixture from '../../contracts/fixtures/records/agent.json' with { type: 'json' };
import hookFixture from '../../contracts/fixtures/records/hook.json' with { type: 'json' };
import marketplaceFixture from '../../contracts/fixtures/records/marketplace.json' with { type: 'json' };
import mcpServerFixture from '../../contracts/fixtures/records/mcp-server.json' with { type: 'json' };
import outputStyleFixture from '../../contracts/fixtures/records/output-style.json' with { type: 'json' };
import pluginFixture from '../../contracts/fixtures/records/plugin.json' with { type: 'json' };
import skillFixture from '../../contracts/fixtures/records/skill.json' with { type: 'json' };
import { currentRubric } from './rubrics.ts';
import { informationLabels, type Scorable, safetyFlags, score } from './score.ts';

// Neutral v2 reception signals (stars 6.62 + starTrend 4 + adoption 3.52 + sentiment 3 = 17.14).
const reception = { stars: 1000, starTrend: 0, adoption: 50, sentiment: 0.5 };
const withReception = <T extends Scorable>(record: T): T => ({
  ...record,
  signals: { ...reception, ...record.signals },
});

const agent = agentRecord.parse(agentFixture);
const hook = hookRecord.parse(hookFixture);
const marketplace = marketplaceRecord.parse(marketplaceFixture);
const mcpServer = withReception(mcpServerRecord.parse(mcpServerFixture));
const outputStyle = outputStyleRecord.parse(outputStyleFixture);
const plugin = withReception(pluginRecord.parse(pluginFixture));
const skill = withReception(skillRecord.parse(skillFixture));

// The fixtures were pushed on 2026-10-30T08:15:00Z; the 90-day step ends at the end of 2027-01-29.
const now = '2026-11-17';

function scored(record: Scorable, at = now) {
  return score(record, currentRubric(record.kind), at);
}

describe('total at a fixed run date', () => {
  it.each([
    ['skill', skill, 85.73],
    ['agent', agent, 90],
    ['plugin', plugin, 80.94],
    ['marketplace', marketplace, 75],
    ['hook', hook, 100],
    ['mcp-server', mcpServer, 56.14],
    ['output-style', outputStyle, 90],
  ])('%s', (_kind, record, total) => expect(scored(record).total).toBe(total));
});

describe('no token-cost points without content, so an empty item scores below the same item with content', () => {
  it.each([
    ['skill', { ...skill, signals: { ...skill.signals, bodyLines: 0, bodyTokens: 0 } }, skill, [73.14, 85.73]],
    ['agent', { ...agent, signals: { ...agent.signals, bodyLines: 0, bodyTokens: 0 } }, agent, [70, 90]],
    [
      'output-style',
      { ...outputStyle, signals: { ...outputStyle.signals, bodyLines: 0, tokens: 20 } },
      outputStyle,
      [50, 90],
    ],
    [
      'plugin',
      { ...plugin, signals: { ...plugin.signals, alwaysOnComponents: 0, hasComponents: false } },
      plugin,
      [70.94, 80.94],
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
  ).toEqual({ signal: 'alwaysOnComponents', points: 0, max: 10, closedGate: 'hasComponents' }));

it('gives each signal its points', () =>
  expect(scored(skill).parts).toEqual([
    { signal: 'stars', points: 6.62, max: 10 },
    { signal: 'starTrend', points: 4, max: 8 },
    { signal: 'adoption', points: 3.52, max: 6 },
    { signal: 'sentiment', points: 3, max: 6 },
    { signal: 'lastPush', points: 8, max: 8 },
    { signal: 'recentCommits', points: 4, max: 4 },
    { signal: 'release', points: 3, max: 3 },
    { signal: 'license', points: 5, max: 5 },
    { signal: 'nameValid', points: 4, max: 4 },
    { signal: 'descriptionLength', points: 5, max: 5 },
    { signal: 'bodyLines', points: 4, max: 4 },
    { signal: 'licenseField', points: 2, max: 2 },
    { signal: 'metadataTokens', points: 2.4, max: 3 },
    { signal: 'bodyTokens', points: 3.68, max: 4 },
    { signal: 'readMinutes', points: 1.84, max: 2 },
    { signal: 'toolClasses', points: 0.67, max: 1 },
    { signal: 'safety', points: 25, max: 25 },
  ]));

const skillPart = (signals: Record<string, number>, id: string) =>
  scored({ ...skill, signals: { ...skill.signals, ...signals } }).parts.find(({ signal }) => signal === id)?.points;

it('scales stars logarithmically and penalizes losing stars over time', () => {
  expect([
    skillPart({ stars: 10 }, 'stars'),
    skillPart({ stars: 100 }, 'stars'),
    skillPart({ stars: 10000 }, 'stars'),
  ]).toEqual([0, 3.25, 10]);
  expect([
    skillPart({ starTrend: -0.1 }, 'starTrend'),
    skillPart({ starTrend: -0.05 }, 'starTrend'),
    skillPart({ starTrend: 0 }, 'starTrend'),
    skillPart({ starTrend: 0.05 }, 'starTrend'),
    skillPart({ starTrend: 0.1 }, 'starTrend'),
  ]).toEqual([0, 2, 4, 6, 8]);
  expect([skillPart({ sentiment: 0 }, 'sentiment'), skillPart({ sentiment: 1 }, 'sentiment')]).toEqual([0, 6]);
});

it('gives byte-identical output for two runs with the same run date', () =>
  expect(JSON.stringify(scored(plugin))).toBe(JSON.stringify(scored(structuredClone(plugin)))));

it('gives a byte-identical score at a later run date that crosses no age step', () =>
  expect(JSON.stringify(scored(skill, '2027-01-29'))).toBe(JSON.stringify(scored(skill))));

it('lowers the push-age points once the age crosses the 90-day step', () =>
  expect(scored(skill, '2027-01-30').parts.find(({ signal }) => signal === 'lastPush')).toEqual({
    signal: 'lastPush',
    points: 6,
    max: 8,
  }));

it('gives an archived item no maintenance points', () =>
  expect(
    scored({ ...skill, maintenance: { pushedAt: '2026-10-30T08:15:00Z', recentCommits: '5+', archived: true } }).total,
  ).toBe(70.73));

it('gives half the license points to a license no SPDX id names', () =>
  expect(scored({ ...agent, license: { source: 'github-detected', class: 'none' } }).total).toBe(85));

it('gives no license points to a license the item withholds', () =>
  expect(scored({ ...agent, license: { source: 'frontmatter', class: 'none', withheld: true } }).total).toBe(80));

it('takes points off for a risk flag only, not for a declared capability', () =>
  expect(scored({ ...plugin, flags: ['hook-shell-command', 'hook-session-start', 'unpinned-source'] }).total).toBe(
    70.94,
  ));

it('takes points off an agent for an instruction risk flag, not for inheriting every tool', () =>
  expect(scored({ ...agent, flags: ['agent-inherits-all-tools', 'injection-phrase'] }).total).toBe(75));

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
    ['with tests', { ...database, signals: tested }, 85.73],
    [
      'with tests and unrestricted Bash',
      { ...database, signals: tested, flags: ['high-stakes', 'allowed-tools-unrestricted-bash'] },
      74,
    ],
    [
      'below the cap, archived',
      { ...database, maintenance: { pushedAt: '2026-10-30T08:15:00Z', recentCommits: '5+', archived: true } },
      70.73,
    ],
  ] satisfies [string, Scorable, number][])('%s', (_case, record, total) => expect(scored(record).total).toBe(total));
});

it('gives the official listing its points as a signal', () =>
  expect(scored({ ...plugin, signals: { ...plugin.signals, listedOfficialMarketplace: true } }).total).toBe(85.94));

it('refuses a record that lacks a signal of its rubric', () =>
  expect(() => scored({ ...hook, signals: { release: true } })).toThrow(
    'The hook record has no signal matchersSpecific',
  ));

it('refuses a number signal that is not finite', () =>
  expect(() => scored({ ...skill, signals: { ...skill.signals, bodyTokens: Number.NaN } })).toThrow(
    'Signal bodyTokens is not a finite number',
  ));

it('refuses a rubric of another kind', () =>
  expect(() => score(skill, currentRubric('agent'), now)).toThrow('A agent rubric cannot score a skill record'));
