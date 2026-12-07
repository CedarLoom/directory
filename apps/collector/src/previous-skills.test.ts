import { expect, it } from 'vitest';
import { locationFromSourceLink, readPreviousSkills } from './previous-skills.ts';

it('recovers root, HEAD, pinned and slash-ref GitHub locations from source links', () => {
  expect([
    locationFromSourceLink('https://github.com/acme/one-skill'),
    locationFromSourceLink('https://github.com/acme/skills/tree/HEAD/skills/pdf'),
    locationFromSourceLink('https://github.com/acme/skills/tree/release/v1/skills/pdf', 'skills/pdf'),
    locationFromSourceLink('https://example.com/acme/skills'),
  ]).toEqual([
    { owner: 'acme', repo: 'one-skill', path: '', ref: 'HEAD' },
    { owner: 'acme', repo: 'skills', path: 'skills/pdf', ref: 'HEAD' },
    { owner: 'acme', repo: 'skills', path: 'skills/pdf', ref: 'release/v1' },
    undefined,
  ]);
});

const previousFiles = new Map<string, string>([
  [
    'records/plugin/gh.acme.kit.plugins.core.json',
    JSON.stringify({
      id: 'gh.acme.kit.plugins.core',
      kind: 'plugin',
      links: { source: 'https://github.com/acme/kit/tree/HEAD/plugins/core' },
    }),
  ],
  [
    'records/skill/gh.acme.solo.skills.lint.json',
    JSON.stringify({
      id: 'gh.acme.solo.skills.lint',
      kind: 'skill',
      name: 'lint',
      links: { source: 'https://github.com/acme/solo/tree/HEAD/skills/lint' },
      listedIn: [],
      provenance: ['github'],
    }),
  ],
  [
    'records/skill/gh.acme.kit.plugins.core.skills.check.json',
    JSON.stringify({
      id: 'gh.acme.kit.plugins.core.skills.check',
      kind: 'skill',
      name: 'check',
      container: 'gh.acme.kit.plugins.core',
      links: { source: 'https://github.com/acme/kit/tree/HEAD/plugins/core/skills/check' },
      listedIn: [],
      provenance: ['github'],
    }),
  ],
  [
    'records/skill/gh.acme.orphan.skills.lost.json',
    JSON.stringify({
      id: 'gh.acme.orphan.skills.lost',
      kind: 'skill',
      name: 'lost',
      container: 'gh.acme.orphan.plugins.missing',
      links: { source: 'https://github.com/acme/orphan/tree/HEAD/skills/lost' },
      listedIn: [],
      provenance: ['github'],
    }),
  ],
]);

it('recovers standalone skills and container-backed skills, skipping skills whose container cannot be located', () => {
  const { candidates, containers } = readPreviousSkills(previousFiles);
  expect({
    ids: candidates.map(({ id }) => id),
    containers: [...containers.entries()],
  }).toEqual({
    ids: ['gh.acme.solo.skills.lint', 'gh.acme.kit.plugins.core.skills.check'],
    containers: [['gh.acme.kit.plugins.core', { owner: 'acme', repo: 'kit', path: 'plugins/core', ref: 'HEAD' }]],
  });
});
