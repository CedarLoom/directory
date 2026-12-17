import { expect, it } from 'vitest';
import { locationFromSourceLink, readPreviousSkills } from './previous-skills.ts';

it('recovers root, HEAD, pinned SHA and slash-ref GitHub locations matched against the item id', () => {
  expect([
    locationFromSourceLink('https://github.com/acme/solo', 'gh.acme.solo'),
    locationFromSourceLink('https://github.com/acme/repo/tree/HEAD/skills/pdf', 'gh.acme.repo.skills.pdf'),
    locationFromSourceLink('https://github.com/acme/repo/tree/release/v1/skills/pdf', 'gh.acme.repo.skills.pdf'),
    locationFromSourceLink('https://github.com/acme/repo/tree/HEAD/skills/other', 'gh.acme.repo.skills.pdf'),
    locationFromSourceLink('https://example.com/acme/repo', 'gh.acme.repo'),
  ]).toEqual([
    { owner: 'acme', repo: 'solo', path: '', ref: 'HEAD' },
    { owner: 'acme', repo: 'repo', path: 'skills/pdf', ref: 'HEAD' },
    { owner: 'acme', repo: 'repo', path: 'skills/pdf', ref: 'release/v1' },
    undefined,
    undefined,
  ]);
});

const baseSkill = {
  format: 'directory-item',
  schemaVersion: 2,
  kind: 'skill',
  firstSeen: '2026-04-01',
  lastChecked: '2026-04-02',
  provenance: ['official-marketplace', 'github'],
  popularity: [{ signal: 'stars', value: 10, scope: 'repository', source: 'github' }],
  maintenance: { archived: false },
  license: { spdx: 'MIT', class: 'permissive', source: 'github' },
  safety: { flags: [] },
  score: { total: 80, rubricVersion: '1.1.0', computedAt: '2026-04-02', signals: {} },
  triggers: [],
  files: { scripts: false, references: false, assets: false },
};

const previousFiles = new Map<string, string>([
  [
    'records/skill/gh.acme.repo.skills.folder-a.json',
    JSON.stringify({
      ...baseSkill,
      id: 'gh.acme.repo.skills.folder-a',
      name: 'declared-other-name',
      listedIn: ['gh.anthropics.claude-plugins-official'],
      links: { source: 'https://github.com/acme/repo/tree/HEAD/skills/folder-a' },
    }),
  ],
  [
    'records/skill/gh.acme.shared.skills.shared-one.json',
    JSON.stringify({
      ...baseSkill,
      id: 'gh.acme.shared.skills.shared-one',
      name: 'shared-one',
      links: { source: 'https://github.com/acme/shared/tree/HEAD/skills/shared-one' },
      license: { spdx: 'MIT', class: 'permissive', source: 'manifest' },
    }),
  ],
  [
    'records/skill/gh.acme.unlicensed.skills.bare.json',
    JSON.stringify({
      ...baseSkill,
      id: 'gh.acme.unlicensed.skills.bare',
      name: 'bare',
      links: { source: 'https://github.com/acme/unlicensed/tree/HEAD/skills/bare' },
      license: { class: 'none' },
    }),
  ],
  ['records/skill/broken.json', 'not json'],
]);

it('derives folder names from location, resets listedIn/provenance, keeps unlicensed skills and marks shared-folder manifest skills', () => {
  const { candidates, sharedManifestIds } = readPreviousSkills(previousFiles, () => undefined);
  expect({
    candidates: candidates.map(({ id, name, listedIn, provenance, location }) => ({
      id,
      name,
      listedIn,
      provenance,
      location,
    })),
    sharedManifestIds: [...sharedManifestIds],
  }).toEqual({
    candidates: [
      {
        id: 'gh.acme.repo.skills.folder-a',
        name: 'folder-a',
        listedIn: [],
        provenance: ['github'],
        location: { owner: 'acme', repo: 'repo', path: 'skills/folder-a', ref: 'HEAD' },
      },
      {
        id: 'gh.acme.shared.skills.shared-one',
        name: 'shared-one',
        listedIn: [],
        provenance: ['github'],
        location: { owner: 'acme', repo: 'shared', path: 'skills/shared-one', ref: 'HEAD' },
      },
      {
        id: 'gh.acme.unlicensed.skills.bare',
        name: 'bare',
        listedIn: [],
        provenance: ['github'],
        location: { owner: 'acme', repo: 'unlicensed', path: 'skills/bare', ref: 'HEAD' },
      },
    ],
    sharedManifestIds: ['gh.acme.shared.skills.shared-one'],
  });
});
