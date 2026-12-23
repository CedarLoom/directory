import { Ajv2020 } from 'ajv/dist/2020.js';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import auditFixture from '../fixtures/audit.json' with { type: 'json' };
import auditRunFixture from '../fixtures/audit-run.json' with { type: 'json' };
import committedCategories from '../../../curation/categories.json' with { type: 'json' };
import committedCorrections from '../../../curation/corrections.json' with { type: 'json' };
import committedExclusions from '../../../curation/exclusions.json' with { type: 'json' };
import correctionsFixture from '../fixtures/corrections.json' with { type: 'json' };
import departuresFixture from '../fixtures/departures.json' with { type: 'json' };
import exclusionsFixture from '../fixtures/exclusions.json' with { type: 'json' };
import historyFixture from '../fixtures/history.json' with { type: 'json' };
import indexFixture from '../fixtures/index.json' with { type: 'json' };
import metaFixture from '../fixtures/meta.json' with { type: 'json' };
import popularityFixture from '../fixtures/popularity.json' with { type: 'json' };
import extension from '../fixtures/records/extension.json' with { type: 'json' };
import marketplace from '../fixtures/records/marketplace.json' with { type: 'json' };
import plugin from '../fixtures/records/plugin.json' with { type: 'json' };
import skill from '../fixtures/records/skill.json' with { type: 'json' };
import rubricFixture from '../fixtures/rubric.json' with { type: 'json' };
import {
  auditFile,
  auditRunFile,
  categoriesFile,
  correctionsFile,
  departuresFile,
  exclusionsFile,
  extensionRecord,
  historyFile,
  indexFile,
  isDroppedRecord,
  marketplaceRecord,
  metaFile,
  pluginRecord,
  popularityFile,
  rubricFile,
  skillRecord,
} from './index.ts';

const records = [
  ['marketplace', marketplaceRecord, marketplace],
  ['plugin', pluginRecord, plugin],
  ['skill', skillRecord, skill],
] as const;

const files = [
  ...records,
  // No rubric scores an extension, so the record tests of the scored kinds do not apply to it.
  ['extension', extensionRecord, extension],
  ['index', indexFile, indexFixture],
  ['meta', metaFile, metaFixture],
  ['rubric', rubricFile, rubricFixture],
  ['exclusions', exclusionsFile, exclusionsFixture],
  ['corrections', correctionsFile, correctionsFixture],
  // The committed file is its fixture, so a pull request finds an invalid entry before a refresh reads it.
  ['categories', categoriesFile, committedCategories],
  ['departures', departuresFile, departuresFixture],
  ['history', historyFile, historyFixture],
  ['popularity', popularityFile, popularityFixture],
  ['audit', auditFile, auditFixture],
  ['audit-run', auditRunFile, auditRunFixture],
] as const;

describe.each(files)('%s', (name, schema, fixture) => {
  it('matches its committed JSON Schema', async () => {
    const generated = `${JSON.stringify(z.toJSONSchema(schema), null, 2)}\n`;
    await expect(generated).toMatchFileSnapshot(`../schemas/v1/${name}.schema.json`);
  });

  it('accepts its fixture', () => expect(schema.safeParse(fixture).error).toBeUndefined());
});

it('refuses a batch id in an audit run record, as the record goes public', () =>
  expect(auditRunFile.safeParse({ ...auditRunFixture, batchId: 'msgbatch_01' }).error?.issues).toMatchObject([
    { code: 'unrecognized_keys', keys: ['batchId'] },
  ]));

// Only `publish`, the last step of a refresh, reads it, so a pull request finds an invalid entry here.
it('accepts the committed corrections file', () =>
  expect(correctionsFile.safeParse(committedCorrections).error).toBeUndefined());

it('accepts the committed exclusions file and requires keyCheck when entries are added', () =>
  expect([
    exclusionsFile.safeParse(committedExclusions).success,
    exclusionsFile.safeParse({ ...without(committedExclusions, 'keyCheck'), hashes: [exclusionsFixture.hashes[0]] })
      .success,
  ]).toEqual([true, false]));

describe.each(records)('%s record', (_kind, schema, fixture) => {
  it('refuses a free-text field', () =>
    expect(schema.safeParse({ ...fixture, description: 'Reviews your pull requests.' }).error?.issues).toMatchObject([
      { code: 'unrecognized_keys', keys: ['description'], path: [] },
    ]));

  it('accepts a record without a score', () =>
    expect(schema.safeParse(without(fixture, 'score')).error).toBeUndefined());

  it('refuses prose in the name', () =>
    expect(schema.safeParse({ ...fixture, name: 'Reviews your pull requests' }).error?.issues).toMatchObject([
      { code: 'invalid_format', path: ['name'] },
    ]));

  it('refuses an unknown SPDX id', () =>
    expect(
      schema.safeParse({ ...fixture, license: { ...fixture.license, spdx: 'Apache-3.0' } }).error?.issues,
    ).toMatchObject([
      { code: 'invalid_format', path: ['license', 'spdx'] },
      { code: 'custom', path: ['license', 'spdx'] },
    ]));

  it('accepts an SPDX expression of listed ids', () =>
    expect(
      [
        'MIT OR Apache-2.0',
        '(GPL-2.0-or-later OR ISC) AND MIT',
        'GPL-2.0-only WITH Classpath-exception-2.0 OR Apache-1.0+',
      ].filter((spdx) => !schema.safeParse({ ...fixture, license: { ...fixture.license, spdx } }).success),
    ).toEqual([]));

  it('refuses a malformed SPDX expression, one with a LicenseRef or an unlisted exception, and another spelling', () =>
    expect(
      [
        'MIT OR',
        'MIT or Apache-2.0',
        '(MIT',
        ' MIT',
        'MIT\nOR ISC',
        'MIT OR LicenseRef-Call-555-0100',
        'GPL-2.0-only WITH Visit-example.com',
        'MIT WITH MIT',
        '(MIT)',
        'MIT  OR ISC',
        'mit',
        'GPL-2.0+',
        'MIT AND (ISC AND 0BSD)',
        '(MIT AND ISC) OR 0BSD',
        'GPL-2.0-only+',
      ].filter((spdx) => schema.safeParse({ ...fixture, license: { ...fixture.license, spdx } }).success),
    ).toEqual([]));
});

describe.each(records)('%s score', (_kind, schema, fixture) => {
  const gated = (schemaVersion: number) => ({
    ...fixture,
    schemaVersion,
    score: { ...fixture.score, parts: [{ signal: 'hasEvals', points: 5, max: 5, closedGate: 'hasComponents' }] },
  });

  it('refuses points beside a closed gate from schemaVersion 2 on', () =>
    expect([schema.safeParse(gated(1)).error, schema.safeParse(gated(2)).error?.issues]).toMatchObject([
      undefined,
      [{ code: 'custom', path: ['score', 'parts', 0] }],
    ]));
});

const { kind: _kind, id: _id, inputHash: _inputHash, schemaVersion: _version, ...recordAudit } = auditFixture;
const judged = {
  model: 'claude-haiku-5-5',
  total: 87.5,
  parts: [{ criterion: 'earnsContext', points: 12.5, max: 25 }],
};

it.each([
  ['skill', skillRecord, skill, 16],
  ['plugin', pluginRecord, plugin, 11],
] as const)('refuses an audit and judged points before %s schemaVersion %i', (_name, schema, fixture, version) => {
  const audited = (schemaVersion: number) => ({
    ...fixture,
    schemaVersion,
    audit: recordAudit,
    score: { ...fixture.score, judged },
  });
  // Only the audit rule is checked: a record of the later version also needs the fields its earlier versions added.
  const issues = (schemaVersion: number) =>
    schema
      .safeParse(audited(schemaVersion))
      .error?.issues.filter(({ message }) => message.includes('audit') || message.includes('judged'))
      .map(({ path }) => path);
  expect([issues(version - 1), issues(version)]).toEqual([[['audit'], ['score', 'judged']], []]);
});

it('refuses an audit file with both answers and unjudged, or neither', () =>
  expect([
    auditFile.safeParse({ ...auditFixture, unjudged: true }).success,
    auditFile.safeParse(without(auditFixture, 'answers')).success,
    auditFile.safeParse({ ...without(auditFixture, 'answers'), unjudged: true }).success,
  ]).toEqual([false, false, true]));

const fitIssuePaths = (schemaVersion: number, cedarloomFit: object) =>
  pluginRecord.safeParse({ ...plugin, schemaVersion, cedarloomFit }).error?.issues.map(({ path }) => path);

it('refuses a fit reason before plugin schemaVersion 4 and, from it on, an assessed fit without a reason', () => {
  const reason = 'A skill for review.';
  expect([
    fitIssuePaths(3, { label: 'may-conflict', tags: [], reason }),
    fitIssuePaths(4, { label: 'may-conflict', tags: [] }),
    fitIssuePaths(4, { label: 'not-assessed', tags: [], reason }),
    fitIssuePaths(4, { label: 'may-conflict', tags: [], reason }),
    fitIssuePaths(3, { label: 'may-conflict', tags: [] }),
  ]).toEqual([
    [['cedarloomFit', 'reason']],
    [['cedarloomFit', 'reason']],
    [['cedarloomFit', 'reason']],
    undefined,
    undefined,
  ]);
});

type Path = readonly (string | number)[];
const commonObjects: Path[] = [
  ['links'],
  ['license'],
  ['popularity', 0],
  ['cedarloomFit'],
  ['score'],
  ['score', 'rubric'],
  ['score', 'parts', 0],
];
const maintenanceObjects: Path[] = [['maintenance'], ['maintenance', 'latestRelease']];
const objects: [string, z.ZodType, unknown, Path[]][] = [
  ['marketplace', marketplaceRecord, marketplace, [...commonObjects, ...maintenanceObjects]],
  ['plugin', pluginRecord, plugin, [...commonObjects, ...maintenanceObjects, ['components'], ['summary']]],
  ['skill', skillRecord, skill, [...commonObjects, ...maintenanceObjects, ['tokens'], ['files']]],
  ['index', indexFile, indexFixture, [[], ['items', 0]]],
  ['meta', metaFile, metaFixture, [[], ['sources', 0], ['stats']]],
  ['rubric', rubricFile, rubricFixture, [[], ['signals', 0], ['signals', 0, 'scale'], ['flagPenalties', 0]]],
  ['exclusions', exclusionsFile, exclusionsFixture, [[]]],
  ['history', historyFile, historyFixture, [[], ['entries', 0]]],
  ['popularity', popularityFile, popularityFixture, [[], ['snapshots', 0]]],
];

function isObject(value: unknown): value is Record<string | number, unknown> {
  return typeof value === 'object' && value !== null;
}

/** A copy of `value` with a free-text key added to the object at `path`. */
function withNote(value: unknown, path: Path): unknown {
  const copy = structuredClone(value);
  const target = path.reduce<unknown>((object, key) => (isObject(object) ? object[key] : undefined), copy);
  if (!isObject(target)) throw new Error(`The fixture has no object at ${path.join('.')}`);
  target['note'] = 'Free for personal use.';
  return copy;
}

function without(value: object, key: string): Record<string, unknown> {
  return Object.fromEntries(Object.entries(value).filter(([name]) => name !== key));
}

describe.each(objects)('%s', (_name, schema, fixture, paths) => {
  it.each(paths.map((path) => [path.join('.') || 'the top level', path] as const))(
    'refuses a free-text field at %s',
    (_at, path) =>
      expect(schema.safeParse(withNote(fixture, path)).error?.issues).toMatchObject([
        { code: 'unrecognized_keys', keys: ['note'], path },
      ]),
  );
});

describe('license', () => {
  const validatePlugin = new Ajv2020({ strict: false }).compile(z.toJSONSchema(pluginRecord));

  // The JSON Schema must hold what zod holds: a withheld license has a manifest or frontmatter source, class none and no spdx.
  it.each([
    ['no source', { class: 'none' }, true],
    ['MIT from a manifest', { spdx: 'MIT', source: 'manifest', class: 'permissive' }, true],
    ['withheld from frontmatter', { source: 'frontmatter', class: 'none', withheld: true }, true],
    ['withheld from a manifest', { source: 'manifest', class: 'none', withheld: true }, true],
    ['withheld without a source', { class: 'none', withheld: true }, false],
    ['withheld from GitHub', { source: 'github-detected', class: 'none', withheld: true }, false],
    ['withheld from a license file', { source: 'license-file', class: 'none', withheld: true }, false],
    ['withheld with an SPDX id', { spdx: 'MIT', source: 'manifest', class: 'none', withheld: true }, false],
    ['withheld with a class', { source: 'manifest', class: 'permissive', withheld: true }, false],
    ['withheld false', { source: 'manifest', class: 'none', withheld: false }, false],
  ])('zod and the JSON Schema agree on a license with %s', (_name, license, accepted) => {
    const record = { ...plugin, license };
    expect([pluginRecord.safeParse(record).success, validatePlugin(record)]).toEqual([accepted, accepted]);
  });

  it.each(['GPL-2.0', 'GPL-3.0', 'AGPL-3.0', 'LGPL-2.1'])('accepts %s, a deprecated id GitHub detects', (spdx) =>
    expect(
      pluginRecord.safeParse({ ...plugin, license: { spdx, source: 'github-detected', class: 'copyleft' } }).error,
    ).toBeUndefined(),
  );
});

it('accepts a plugin on another git host, which has no source link or maintenance facts', () =>
  expect(
    pluginRecord.safeParse({
      ...without(plugin, 'maintenance'),
      links: { homepage: plugin.links.homepage },
      sourceKind: 'url',
      pin: 'sha',
    }).error,
  ).toBeUndefined());

it('refuses a star count in a record, which keeps a pointer to the popularity file', () =>
  expect(
    skillRecord.safeParse({
      ...skill,
      popularity: [{ signal: 'stars', value: 412, scope: 'repository', source: 'github' }],
    }).error?.issues,
  ).toMatchObject([
    { code: 'invalid_type', path: ['popularity', 0, 'ref'] },
    { code: 'unrecognized_keys', keys: ['value'], path: ['popularity', 0] },
  ]));

it('accepts an index row without a score', () =>
  expect(
    indexFile.safeParse({ ...indexFixture, items: indexFixture.items.map((item) => without(item, 'score')) }).error,
  ).toBeUndefined());

describe('links', () => {
  it.each([
    'http://github.com/example-org/plugins',
    'https://example.org/plugins',
    'https://github.com.example.org/plugins',
    'https://user:secret@github.com/example-org/plugins',
    'https://github.com:8443/example-org/plugins',
    'https://github.com/example-org/plugins?ref=directory',
  ])('refuses %s', (url) =>
    expect(pluginRecord.safeParse({ ...plugin, links: { ...plugin.links, source: url } }).error?.issues).toMatchObject([
      { code: 'invalid_format', path: ['links', 'source'] },
    ]),
  );
});

describe('ownerAvatarUrl', () => {
  it.each([
    'https://avatars.githubusercontent.com/u/583231?v=4',
    'https://avatars.githubusercontent.com/u/583231?u=a59fef2a493e2b67dd13754231daf220c82ba84d&v=4',
  ])('accepts %s with the item last commit', (ownerAvatarUrl) =>
    expect(skillRecord.safeParse({ ...skill, ownerAvatarUrl, itemLastCommit: '2026-11-05' }).error).toBeUndefined(),
  );

  it.each([
    'https://example.org/u/583231?v=4',
    'http://avatars.githubusercontent.com/u/583231?v=4',
    'https://avatars.githubusercontent.com/u/583231?v=4&s=40',
    'https://avatars.githubusercontent.com.example.org/u/583231?v=4',
  ])('refuses %s', (ownerAvatarUrl) =>
    expect(skillRecord.safeParse({ ...skill, ownerAvatarUrl }).error?.issues).toMatchObject([
      { code: 'invalid_format', path: ['ownerAvatarUrl'] },
    ]),
  );
});

it('keeps the Trending and Hot figures valid in index v7 and refuses them in v8, which keeps the installs', () => {
  const listed = {
    ...indexFixture.items.find((item) => item.kind === 'plugin'),
    kind: 'skill',
    agents: ['claude-code'],
    installs: 4200,
  };
  const boardFigures = { installs24h: 120, hotChange24h: 15, hotRank: 1 };
  const accepted = (schemaVersion: number, figures: object) =>
    indexFile.safeParse({ schemaVersion, items: [{ ...listed, ...figures }] }).success;
  expect([
    accepted(7, boardFigures),
    accepted(8, {}),
    ...Object.entries(boardFigures).map(([name, figure]) => accepted(8, { [name]: figure })),
  ]).toEqual([true, true, false, false, false]);
});

describe('skills.sh versioning', () => {
  const pluginRow = indexFixture.items.find((item) => item.kind === 'plugin');
  const serverRow = indexFixture.items.find((item) => item.kind === 'mcp-server');
  const skillRow = { ...pluginRow, kind: 'skill' };

  it('refuses skills.sh fields in index v1, accepts them on v2 skill rows, and refuses them on v2 plugin and MCP rows', () => {
    const metrics = { installs: 4200, installs24h: 120, hotChange24h: 15, hotRank: 1 };
    expect([
      indexFile.safeParse({ schemaVersion: 1, items: [{ ...skillRow, ...metrics }] }).success,
      indexFile.safeParse({ schemaVersion: 2, items: [{ ...skillRow, ...metrics }] }).success,
      indexFile.safeParse({ schemaVersion: 2, items: [{ ...pluginRow, installs: 10 }] }).success,
      indexFile.safeParse({ schemaVersion: 2, items: [{ ...serverRow, installs: 10 }] }).success,
    ]).toEqual([false, true, false, false]);
  });

  it('requires meta v2 and skillRecord v3 for skills-sh provenance while keeping closed gates enforced on v3', () => {
    const metaSource = { id: 'skills-sh', readAt: '2026-11-16T06:00:00Z' };
    const gatedV3 = {
      ...skill,
      schemaVersion: 3,
      score: { ...skill.score, parts: [{ signal: 'hasEvals', points: 5, max: 5, closedGate: 'hasComponents' }] },
    };
    expect([
      metaFile.safeParse({ ...metaFixture, schemaVersion: 1, sources: [...metaFixture.sources, metaSource] }).success,
      metaFile.safeParse({ ...metaFixture, schemaVersion: 2, sources: [...metaFixture.sources, metaSource] }).success,
      skillRecord.safeParse({ ...skill, schemaVersion: 1, provenance: ['skills-sh', 'github'] }).success,
      skillRecord.safeParse({ ...skill, schemaVersion: 2, provenance: ['skills-sh', 'github'] }).success,
      skillRecord.safeParse({ ...skill, schemaVersion: 3, provenance: ['skills-sh', 'github'] }).success,
      skillRecord.safeParse(gatedV3).error?.issues,
    ]).toMatchObject([false, true, false, false, true, [{ code: 'custom', path: ['score', 'parts', 0] }]]);
  });

  it('requires skillRecord v4 for the content safety flags', () =>
    expect([
      skillRecord.safeParse({ ...skill, schemaVersion: 3, flags: ['pipe-to-shell'] }).error?.issues,
      skillRecord.safeParse({ ...skill, schemaVersion: 4, flags: ['pipe-to-shell'] }).success,
    ]).toMatchObject([[{ code: 'custom', path: ['flags', 0] }], true]));

  it('requires skillRecord v6 for the flags of hidden instructions and data access', () => {
    const unassessed = { ...skill, cedarloomFit: { label: 'not-assessed', tags: [] } };
    expect([
      skillRecord.safeParse({ ...unassessed, schemaVersion: 5, flags: ['scripts-present', 'prompt-capture'] }).error
        ?.issues,
      skillRecord.safeParse({ ...unassessed, schemaVersion: 6, flags: ['prompt-capture'] }).success,
    ]).toEqual([[expect.objectContaining({ code: 'custom', path: ['flags', 1] })], true]);
  });

  it('requires skillRecord v10 for the high-stakes flag', () => {
    const unassessed = { ...skill, cedarloomFit: { label: 'not-assessed', tags: [] } };
    expect([
      skillRecord.safeParse({ ...unassessed, schemaVersion: 9, flags: ['high-stakes'] }).error?.issues,
      skillRecord.safeParse({ ...unassessed, schemaVersion: 10, flags: ['high-stakes'] }).success,
    ]).toEqual([[expect.objectContaining({ code: 'custom', path: ['flags', 0] })], true]);
  });
});

it('refuses the high-stakes flag in a plugin record', () =>
  expect(pluginRecord.safeParse({ ...plugin, flags: ['high-stakes'] }).error?.issues.map(({ path }) => path)).toEqual([
    ['flags', 0],
  ]));

it('requires skillRecord v8 for the telemetry and paid promotion labels', () => {
  const labeled = {
    ...skill,
    cedarloomFit: { label: 'not-assessed', tags: [] },
    flags: ['telemetry', 'paid-promotion'],
  };
  expect([
    skillRecord.safeParse({ ...labeled, schemaVersion: 7 }).error?.issues,
    skillRecord.safeParse({ ...labeled, schemaVersion: 8 }).success,
  ]).toMatchObject([[{ path: ['flags', 0] }, { path: ['flags', 1] }], true]);
});

it('requires skillRecord v12 for the read size and the instruction list', () => {
  const sized = {
    ...skill,
    cedarloomFit: { label: 'not-assessed', tags: [] },
    words: 120,
    scriptLines: 4,
    instructions: {
      counts: { command: 0, url: 1, 'file-write': 0, 'tool-request': 0 },
      lines: [{ type: 'url', path: 'SKILL.md', line: 3 }],
    },
  };
  expect([
    skillRecord.safeParse({ ...sized, schemaVersion: 11 }).error?.issues,
    skillRecord.safeParse({ ...sized, schemaVersion: 12 }).success,
  ]).toMatchObject([[{ path: ['words'] }, { path: ['scriptLines'] }, { path: ['instructions'] }], true]);
});

const changedSkill = (flags: string[]) => ({
  ...skill,
  schemaVersion: 8,
  cedarloomFit: { label: 'not-assessed', tags: [] },
  sinceLastRating: {
    commit: 'a'.repeat(40),
    files: [{ path: 'SKILL.md', added: 1, removed: 0, flagged: [{ line: 1, flags }] }],
  },
});

it('requires pluginRecord v6 for the telemetry and paid promotion labels', () => {
  const labeled = {
    ...plugin,
    cedarloomFit: { label: 'not-assessed', tags: [] },
    flags: ['telemetry', 'paid-promotion'],
  };
  expect([
    pluginRecord.safeParse({ ...labeled, schemaVersion: 5 }).error?.issues,
    pluginRecord.safeParse({ ...labeled, schemaVersion: 6 }).success,
  ]).toMatchObject([[{ path: ['flags', 0] }, { path: ['flags', 1] }], true]);
});

it('keeps the telemetry and paid promotion labels to the flags of a skill or plugin record', () => {
  expect([
    marketplaceRecord.safeParse({ ...marketplace, flags: ['credential-access'] }).success,
    marketplaceRecord.safeParse({ ...marketplace, flags: ['telemetry'] }).success,
    skillRecord.safeParse(changedSkill(['credential-access'])).success,
    skillRecord.safeParse(changedSkill(['paid-promotion'])).success,
  ]).toEqual([true, false, true, false]);
});

it('requires skillRecord v9 and pluginRecord v7 for the guardrail flag and the flag lines', () => {
  const flagged = {
    cedarloomFit: { label: 'not-assessed', tags: [] },
    flags: ['weakens-guardrails'],
    flagLines: [{ flag: 'weakens-guardrails', file: 'scripts/run.sh', line: 3 }],
  };
  expect([
    skillRecord.safeParse({ ...skill, ...flagged, schemaVersion: 8 }).error?.issues,
    skillRecord.safeParse({ ...skill, ...flagged, schemaVersion: 9 }).success,
    pluginRecord.safeParse({ ...plugin, ...flagged, schemaVersion: 6 }).error?.issues,
    pluginRecord.safeParse({ ...plugin, ...flagged, schemaVersion: 7 }).success,
    skillRecord.safeParse(changedSkill(['weakens-guardrails'])).error?.issues,
    skillRecord.safeParse({ ...changedSkill(['weakens-guardrails']), schemaVersion: 9 }).success,
  ]).toMatchObject([
    [{ path: ['flags', 0] }, { path: ['flagLines'] }],
    true,
    [{ path: ['flags', 0] }, { path: ['flagLines'] }],
    true,
    [{ path: ['sinceLastRating', 'files', 0, 'flagged', 0, 'flags', 0] }],
    true,
  ]);
});

it('refuses a flag line whose file is no path, such as a command a plugin.json gives inline', () => {
  const line = { flag: 'injection-phrase', file: '.claude-plugin/plugin.json#commands.x', line: 1 };
  expect(
    pluginRecord.safeParse({
      ...plugin,
      schemaVersion: 7,
      cedarloomFit: { label: 'not-assessed', tags: [] },
      flagLines: [line],
    }).error?.issues,
  ).toMatchObject([{ path: ['flagLines', 0, 'file'] }]);
});

it('requires skillRecord v11 and pluginRecord v8 for the front matter, manifest and missing file labels', () => {
  const unassessed = { cedarloomFit: { label: 'not-assessed', tags: [] } };
  const labeledSkill = { ...skill, ...unassessed, flags: ['unknown-frontmatter-field', 'missing-file'] };
  const labeledPlugin = { ...plugin, ...unassessed, flags: ['unknown-frontmatter-field', 'unknown-manifest-key'] };
  expect([
    skillRecord.safeParse({ ...labeledSkill, schemaVersion: 10 }).error?.issues,
    skillRecord.safeParse({ ...labeledSkill, schemaVersion: 11 }).success,
    pluginRecord.safeParse({ ...labeledPlugin, schemaVersion: 7 }).error?.issues,
    pluginRecord.safeParse({ ...labeledPlugin, schemaVersion: 8 }).success,
    marketplaceRecord.safeParse({ ...marketplace, flags: ['unknown-frontmatter-field'] }).success,
  ]).toMatchObject([
    [{ path: ['flags', 0] }, { path: ['flags', 1] }],
    true,
    [{ path: ['flags', 0] }, { path: ['flags', 1] }],
    true,
    false,
  ]);
});

it('keeps unknown-manifest-key to plugin records and the file labels off flagged lines', () => {
  const unassessed = { cedarloomFit: { label: 'not-assessed', tags: [] } };
  const skillWith = (fields: object) => ({ ...skill, ...unassessed, schemaVersion: 11, ...fields });
  const pluginWith = (fields: object) => ({ ...plugin, ...unassessed, schemaVersion: 8, ...fields });
  expect([
    skillRecord.safeParse(skillWith({ flags: ['unknown-manifest-key'] })).success,
    skillRecord.safeParse(skillWith({ flagLines: [{ flag: 'missing-file', file: 'SKILL.md', line: 1 }] })).success,
    pluginRecord.safeParse(pluginWith({ flagLines: [{ flag: 'retired-model', file: 'SKILL.md', line: 1 }] })).success,
    pluginRecord.safeParse(pluginWith({ flagLines: [{ flag: 'unknown-manifest-key', file: 'SKILL.md', line: 1 }] }))
      .success,
  ]).toEqual([false, false, false, false]);
});

it('requires skillRecord v17 and pluginRecord v12 for the unknown-tool, duplicate-instruction and retired-model labels', () => {
  const unassessed = { cedarloomFit: { label: 'not-assessed', tags: [] } };
  const flags = ['unknown-tool', 'duplicate-instruction', 'retired-model'];
  const { codexSupport: _skillCodex, ...skillWithout } = { ...skill, ...unassessed };
  const { codexSupport: _pluginCodex, ...pluginWithout } = { ...plugin, ...unassessed };
  const labeledSkill = { ...skillWithout, agents: ['claude-code'], flags };
  const labeledPlugin = { ...pluginWithout, agents: ['claude-code'], flags: ['missing-file', ...flags] };
  expect([
    issuePaths(skillRecord.safeParse({ ...labeledSkill, schemaVersion: 16 })),
    skillRecord.safeParse({ ...labeledSkill, schemaVersion: 17 }).success,
    issuePaths(pluginRecord.safeParse({ ...labeledPlugin, schemaVersion: 11 })),
    pluginRecord.safeParse({ ...labeledPlugin, schemaVersion: 12 }).success,
  ]).toEqual([
    [
      ['flags', 0],
      ['flags', 1],
      ['flags', 2],
    ],
    true,
    [
      ['flags', 0],
      ['flags', 1],
      ['flags', 2],
      ['flags', 3],
    ],
    true,
  ]);
});

const issuePaths = (result: { error?: { issues: { path: PropertyKey[] }[] } | undefined }) =>
  result.error?.issues.map(({ path }) => path);

it('takes agents in place of codexSupport from skillRecord v14 and pluginRecord v9 on', () => {
  const unassessed = { cedarloomFit: { label: 'not-assessed', tags: [] } };
  const { codexSupport: _skillCodex, ...skillWithout } = { ...skill, ...unassessed };
  const { codexSupport: _pluginCodex, ...pluginWithout } = { ...plugin, ...unassessed };
  const agents = ['claude-code', 'codex'];
  expect([
    issuePaths(skillRecord.safeParse({ ...skillWithout, schemaVersion: 13, agents })),
    skillRecord.safeParse({ ...skillWithout, schemaVersion: 14, agents }).success,
    issuePaths(skillRecord.safeParse({ ...skillWithout, schemaVersion: 14 })),
    issuePaths(skillRecord.safeParse({ ...skillWithout, schemaVersion: 14, agents, codexSupport: true })),
    issuePaths(pluginRecord.safeParse({ ...pluginWithout, schemaVersion: 8, agents })),
    pluginRecord.safeParse({ ...pluginWithout, schemaVersion: 9, agents }).success,
    issuePaths(pluginRecord.safeParse({ ...pluginWithout, schemaVersion: 9, agents, codexSupport: false })),
  ]).toEqual([[['agents']], true, [['agents']], [['codexSupport']], [['agents']], true, [['codexSupport']]]);
});

it('takes codex-marketplace provenance from skillRecord v15, pluginRecord v10 and meta v4 on', () => {
  const unassessed = { cedarloomFit: { label: 'not-assessed', tags: [] } };
  const { codexSupport: _skillCodex, ...skillWithout } = { ...skill, ...unassessed, agents: ['claude-code'] };
  const { codexSupport: _pluginCodex, ...pluginWithout } = { ...plugin, ...unassessed, agents: ['codex'] };
  const provenance = ['codex-marketplace', 'github'];
  const { schemaVersions, rubricVersions, stats } = metaFixture;
  const meta = {
    ...metaFixture,
    schemaVersions: pick(schemaVersions),
    rubricVersions: pick(rubricVersions),
    stats: { ...stats, itemsByKind: pick(stats.itemsByKind) },
    sources: [{ id: 'codex-marketplace', readAt: '2026-11-16T06:00:00Z' }],
  };
  expect([
    issuePaths(skillRecord.safeParse({ ...skillWithout, schemaVersion: 14, provenance })),
    skillRecord.safeParse({ ...skillWithout, schemaVersion: 15, provenance }).success,
    issuePaths(pluginRecord.safeParse({ ...pluginWithout, schemaVersion: 9, provenance })),
    pluginRecord.safeParse({ ...pluginWithout, schemaVersion: 10, provenance }).success,
    pluginRecord.safeParse({ ...pluginWithout, schemaVersion: 10, provenance: ['skills-sh'] }).success,
    metaFile.safeParse({ ...meta, schemaVersion: 3 }).success,
    metaFile.safeParse({ ...meta, schemaVersion: 4 }).success,
  ]).toEqual([[['provenance', 0]], true, [['provenance', 0]], true, false, false, true]);
});

it('carries agents on the skill and plugin rows of index v4 only', () => {
  const pluginRow = indexFixture.items.find((item) => item.kind === 'plugin');
  const skillRow = { ...pluginRow, kind: 'skill' };
  const agents = ['claude-code'];
  expect([
    indexFile.safeParse({ schemaVersion: 3, items: [{ ...skillRow, agents }] }).success,
    indexFile.safeParse({
      schemaVersion: 4,
      items: [
        { ...skillRow, agents },
        { ...pluginRow, agents },
      ],
    }).success,
    indexFile.safeParse({ schemaVersion: 4, items: [pluginRow] }).success,
  ]).toEqual([false, true, false]);
});

const pick = (values: Record<string, unknown>) =>
  Object.fromEntries(['marketplace', 'plugin', 'skill'].map((name) => [name, values[name]]));

it('names in meta v3 only the kinds the Directory writes records of', () => {
  const { schemaVersions, rubricVersions, stats } = metaFixture;
  const v3 = {
    ...metaFixture,
    schemaVersion: 3,
    schemaVersions: pick(schemaVersions),
    rubricVersions: pick(rubricVersions),
    stats: { ...stats, itemsByKind: pick(stats.itemsByKind) },
  };
  expect([
    metaFile.safeParse(v3).success,
    metaFile.safeParse({ ...v3, schemaVersions }).error?.issues.map(({ path }) => path),
  ]).toEqual([true, [['schemaVersions']]]);
});

it('tells a record of a kind the Directory no longer writes records of from other paths', () =>
  expect(
    [
      'records/mcp-server/io.github.example-org.weather.json',
      'records/skill/gh.example-org.skills.pdf-forms.json',
      'history/mcp-server/io.github.example-org.weather.json',
      'records/widget/gh.example-org.widget.json',
    ].map(isDroppedRecord),
  ).toEqual([true, false, false, false]));

it('takes category and the agents copilot-cli and orca from pluginRecord v13 and skillRecord v18 on', () => {
  const unassessed = { cedarloomFit: { label: 'not-assessed', tags: [] } };
  const { codexSupport: _skillCodex, ...skillWithout } = { ...skill, ...unassessed, agents: ['claude-code'] };
  const { codexSupport: _pluginCodex, ...pluginWithout } = { ...plugin, ...unassessed, agents: ['codex'] };
  const later = { category: 'workflow', agents: ['copilot-cli', 'orca'] };
  expect([
    issuePaths(pluginRecord.safeParse({ ...pluginWithout, schemaVersion: 12, ...later })),
    pluginRecord.safeParse({ ...pluginWithout, schemaVersion: 13, ...later }).success,
    issuePaths(skillRecord.safeParse({ ...skillWithout, schemaVersion: 17, category: 'workflow' })),
    skillRecord.safeParse({ ...skillWithout, schemaVersion: 18, category: 'workflow' }).success,
    pluginRecord.safeParse({ ...pluginWithout, schemaVersion: 13, category: 'orca-plugin' }).success,
  ]).toEqual([[['category'], ['agents', 0], ['agents', 1]], true, [['category']], true, false]);
});

it('carries category and the later agents on the skill and plugin rows of index v5 only', () => {
  const pluginRow = indexFixture.items.find((item) => item.kind === 'plugin');
  const later = { agents: ['orca'], category: 'accounts-usage' };
  expect([
    indexFile.safeParse({ schemaVersion: 4, items: [{ ...pluginRow, agents: ['orca'] }] }).success,
    indexFile.safeParse({ schemaVersion: 4, items: [{ ...pluginRow, agents: [], category: 'workflow' }] }).success,
    indexFile.safeParse({ schemaVersion: 5, items: [{ ...pluginRow, ...later }] }).success,
  ]).toEqual([false, false, true]);
});

describe('exclusions keyCheck', () => {
  const validateExclusions = new Ajv2020({ strict: false }).compile(z.toJSONSchema(exclusionsFile));
  const hash = exclusionsFixture.hashes[0];

  it.each([
    ['v2 entries without keyCheck', { schemaVersion: 2, hashes: [hash] }, true],
    ['v3 empty without keyCheck', { schemaVersion: 3, hashes: [] }, true],
    ['v3 empty with keyCheck', { schemaVersion: 3, keyCheck: exclusionsFixture.keyCheck, hashes: [] }, true],
    ['v3 entries with keyCheck', { ...exclusionsFixture, schemaVersion: 3 }, true],
    ['v3 entries without keyCheck', { schemaVersion: 3, hashes: [hash] }, false],
  ])('zod and the JSON Schema agree on %s', (_name, file, accepted) =>
    expect([exclusionsFile.safeParse(file).success, validateExclusions(file)]).toEqual([accepted, accepted]),
  );
});

describe('index fitReason', () => {
  const validateIndex = new Ajv2020({ strict: false }).compile(z.toJSONSchema(indexFile));
  const pluginRow = indexFixture.items.find((item) => item.kind === 'plugin');
  const reason = 'Reviews diffs alongside CedarLoom.';

  it.each([
    ['v3 not-assessed with reason', 3, { ...pluginRow, fit: 'not-assessed', fitReason: reason }, true],
    [
      'v4 not-assessed with reason',
      4,
      { ...pluginRow, agents: ['claude-code'], fit: 'not-assessed', fitReason: reason },
      true,
    ],
    [
      'v5 not-assessed with reason',
      5,
      { ...pluginRow, agents: ['claude-code'], fit: 'not-assessed', fitReason: reason },
      true,
    ],
    ['v6 not-assessed without reason', 6, { ...pluginRow, agents: ['claude-code'], fit: 'not-assessed' }, true],
    [
      'v6 not-assessed with reason',
      6,
      { ...pluginRow, agents: ['claude-code'], fit: 'not-assessed', fitReason: reason },
      false,
    ],
    ['v6 assessed with reason', 6, { ...pluginRow, agents: ['claude-code'], fit: 'overlaps', fitReason: reason }, true],
  ])('zod and the JSON Schema agree on %s', (_name, schemaVersion, item, accepted) => {
    const file = { schemaVersion, items: [item] };
    expect([indexFile.safeParse(file).success, validateIndex(file)]).toEqual([accepted, accepted]);
  });
});
