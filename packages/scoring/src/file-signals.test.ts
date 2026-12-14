import { rubricFile } from '@directory/contracts';
import { expect, it } from 'vitest';
import skillRubric from '../../../rubrics/skill/4.1.0.json' with { type: 'json' };
import { pluginFileSignals, skillFileSignals } from './file-signals.ts';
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
  expect(signalParts(rubricFile.parse(skillRubric), skillFileSignals(skillFile, undefined))).toEqual([
    { signal: 'nameValid', points: 3, max: 3 },
    { signal: 'descriptionLength', points: 4, max: 4 },
    { signal: 'bodyLines', points: 4, max: 4 },
    { signal: 'licenseField', points: 2, max: 2 },
    { signal: 'noDatedModels', points: 2, max: 2 },
    { signal: 'listingTokens', points: 2.47, max: 3 },
    { signal: 'bodyTokens', points: 4, max: 4 },
  ]));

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

it('counts a license field that is blank, NOASSERTION or withholds the license as not filled', () => {
  expect(
    [' ', 'NOASSERTION', 'UNLICENSED', 'none', 'Proprietary', 'Proprietary, see TERMS.md'].map((license) =>
      manifestFields({ license }),
    ),
  ).toEqual([0, 0, 0, 0, 0, 1]);
});
