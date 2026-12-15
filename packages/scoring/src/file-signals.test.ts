import { rubricFile } from '@directory/contracts';
import { expect, it } from 'vitest';
import skillRubric from '../../../rubrics/skill/4.1.0.json' with { type: 'json' };
import { orcaFileSignals, pluginFileSignals, skillFileSignals } from './file-signals.ts';
import { signalParts } from './score.ts';

// 24 characters 25 times: a 600-character description, so the listing holds 611 characters, 153 tokens.
const skillFile = `---
name: review-diff
description: ${'Reviews a diff for bugs.'.repeat(25)}
license: MIT
---
# Review

Read the diff.
`;

it('gives a SKILL.md the points of each signal it decides on its own', () =>
  expect(
    Object.fromEntries(
      signalParts(rubricFile.parse(skillRubric), skillFileSignals(skillFile, undefined)).map(({ signal, points }) => [
        signal,
        points,
      ]),
    ),
  ).toEqual({
    nameValid: 3,
    descriptionLength: 4,
    bodyLines: 4,
    licenseField: 2,
    noDatedModels: 2,
    listingTokens: 2.47,
    bodyTokens: 4,
  }));

const licenseField = (license: string | undefined) =>
  skillFileSignals(`---\nname: lint\n${license === undefined ? '' : `license: ${license}\n`}---\nBody\n`, 'lint')
    .licenseField;

it('counts a license field only when it is neither blank, NOASSERTION nor withheld', () =>
  expect(
    [
      'MIT',
      'See LICENSE.txt',
      'UNLICENSED',
      'Proprietary',
      'Proprietary, all rights reserved',
      'NOASSERTION',
      "' '",
      undefined,
    ].map(licenseField),
  ).toEqual([true, true, false, false, true, false, false, false]));

const nameValid = (name: string) => pluginFileSignals({ name }, undefined).nameValid;

it('accepts a kebab-case plugin name that starts with claude, as official plugins do', () =>
  expect(['claude-code-setup', 'Lint'].map(nameValid)).toEqual([true, false]));

const manifestFields = (fields: object) => pluginFileSignals(fields, 'lint').manifestFields;

it('counts only manifest fields that hold a value', () => {
  expect([
    manifestFields({ description: '', author: {}, homepage: null, license: '' }),
    manifestFields({ version: '1.0.0', description: 'Lints.', author: { name: 'Ada' }, homepage: 'x', license: 'MIT' }),
  ]).toEqual([0, 5]);
});

it('counts the filled fields of orca-plugin.json and reads its id as the name', () => {
  const full = {
    id: 'cswap',
    name: 'cswap',
    version: '0.5.2',
    description: 'Shows the active account.',
    license: 'MIT',
    engines: { orca: '>=1.4.248' },
  };
  expect([
    orcaFileSignals(full),
    orcaFileSignals({ id: 'Cswap', name: '', version: 'v 1', license: 'NOASSERTION', engines: { orca: '^1.4.0' } }),
  ]).toEqual([
    { manifestFields: 5, nameValid: true },
    { manifestFields: 0, nameValid: false },
  ]);
});

it('counts a license field that is blank, NOASSERTION or withholds the license as not filled', () => {
  expect(
    [' ', 'NOASSERTION', 'UNLICENSED', 'none', 'Proprietary', 'Proprietary, see TERMS.md'].map((license) =>
      manifestFields({ license }),
    ),
  ).toEqual([0, 0, 0, 0, 0, 1]);
});
