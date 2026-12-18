import { indexFile } from '@directory/contracts';
import { expect, it } from 'vitest';
import indexJson from '../fixtures/data/v1/index.json' with { type: 'json' };
import { isListedRow } from './vocabulary.ts';

it('lists skill, plugin and extension rows from an index and drops marketplaces', () => {
  const listed = indexFile.parse(indexJson).items.filter(isListedRow);
  expect(listed.map((row) => `${row.kind}:${row.id}`)).toEqual([
    'plugin:gh.example-org.plugins.code-review',
    'plugin:gh.acme-labs.release-notes',
    'plugin:gh.nightly-build.ci-helper',
    'skill:gh.example-org.skills.pdf-forms',
    'skill:gh.example-org.skills.sql-review',
    'skill:gh.quiet-coder.brainstorm-skill.brainstorm',
    'skill:gh.example-org.plugins',
    'extension:gh.example-org.usage-panel',
  ]);
});
