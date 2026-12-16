import { expect, it } from 'vitest';
import type { Candidate } from './candidate.ts';
import { addedExclusions, applyExclusions, ExclusionsKeyError, parseExclusions } from './exclusions.ts';

const key = 'test-key-for-the-exclusion-hashes-only';
// The keyed hash of the text `exclusions`.
const keyCheck = '6dff3e273c8ce957d236e4400efe3ce0cc9cd9b4fe5ee08f2c9c59c950407f63';
const exclusionsText = (...hashes: string[]) => JSON.stringify({ schemaVersion: 2, keyCheck, hashes });

function candidate(kind: Candidate['kind'], id: string, container?: string): Candidate {
  return {
    kind,
    id,
    name: id.split('.').at(-1) ?? id,
    links: {},
    ...(container === undefined ? {} : { container }),
    listedIn: ['gh.example-org.marketplace'],
    provenance: ['official-marketplace'],
  };
}

it('leaves out an excluded item and the items it contains', () => {
  const candidates = [
    candidate('plugin', 'gh.example-org.lint'),
    candidate('skill', 'gh.example-org.lint.skills.check', 'gh.example-org.lint'),
    candidate('plugin', 'gh.example-org.format'),
    candidate('skill', 'gh.example-org.format.skills.style', 'gh.example-org.format'),
    candidate('skill', 'gh.example-org.format.skills.fix', 'gh.example-org.format'),
  ];
  // The keyed hashes of gh.example-org.lint and gh.example-org.format.skills.fix.
  const excluded = parseExclusions(
    exclusionsText(
      '4fb16c1b2387b692ab7bebd3a47d064be2650b071892da87ebd36b423bbf6537',
      '8055e76a70b4de542a0752875bd3b34c4025d32464841b400327c85f0350a668',
    ),
    key,
  );
  expect(applyExclusions(candidates, excluded).map(({ id }) => id)).toEqual([
    'gh.example-org.format',
    'gh.example-org.format.skills.style',
  ]);
});

it('leaves out every item in an excluded repository', () => {
  const location = { owner: 'acme', repo: 'market', ref: 'HEAD' };
  const candidates = [
    { ...candidate('plugin', 'gh.acme.market.plugins.foo'), location: { ...location, path: 'plugins/foo' } },
    { ...candidate('plugin', 'gh.acme.tools'), location: { ...location, repo: 'tools', path: '' } },
  ];
  // The keyed hash of gh.acme.market.
  const excluded = parseExclusions(
    exclusionsText('46659e715f4762d840a82ccbd601b7f7abf95818cdb3c0d27bd6b9d5dad974c3'),
    key,
  );
  expect(applyExclusions(candidates, excluded).map(({ id }) => id)).toEqual(['gh.acme.tools']);
});

it('leaves out every item of an excluded owner and every skill with an excluded name word', () => {
  const location = { owner: 'acme', repo: 'market', ref: 'HEAD', path: '' };
  const candidates = [
    { ...candidate('plugin', 'gh.acme.market'), location },
    candidate('skill', 'gh.acme.tools.skills.fmt'),
    candidate('skill', 'gh.acme-labs.tools.skills.fmt'),
    candidate('skill', 'gh.example-org.kit.skills.lint-fix'),
    candidate('plugin', 'gh.example-org.kit.plugins.lint'),
    candidate('skill', 'gh.example-org.kit.skills.linter'),
  ];
  // The keyed hashes of gh.acme and name:lint.
  const excluded = parseExclusions(
    exclusionsText(
      '3595ef07842fae72fe5a54aea4ab8185d71b1f1d7b913cd34bbdbb416705ac57',
      '8170a317daaa4e5a9d27a9414f9be020fc8d92cebb0f165270c6d6ec826aeeae',
    ),
    key,
  );
  expect(applyExclusions(candidates, excluded).map(({ id }) => id)).toEqual([
    'gh.acme-labs.tools.skills.fmt',
    'gh.example-org.kit.plugins.lint',
    'gh.example-org.kit.skills.linter',
  ]);
});

it('adds the hash of a value with the keyCheck, once', () =>
  // The keyed hashes of `exclusions`, gh.example-org.lint and name:lint that the tests above exclude items with.
  expect(
    JSON.parse(
      addedExclusions(
        addedExclusions(
          exclusionsText('4fb16c1b2387b692ab7bebd3a47d064be2650b071892da87ebd36b423bbf6537'),
          'gh.example-org.lint',
          key,
        ),
        'name:lint',
        key,
      ),
    ),
  ).toEqual({
    schemaVersion: 3,
    keyCheck,
    hashes: [
      '4fb16c1b2387b692ab7bebd3a47d064be2650b071892da87ebd36b423bbf6537',
      '8170a317daaa4e5a9d27a9414f9be020fc8d92cebb0f165270c6d6ec826aeeae',
    ],
  }));

it('refuses an exclusions file that names an id instead of its hash', () =>
  expect(() => parseExclusions(exclusionsText('gh.example-org.lint'), key)).toThrow(/hashes/));

it('refuses exclusions without a key', () =>
  expect(() =>
    parseExclusions(exclusionsText('46659e715f4762d840a82ccbd601b7f7abf95818cdb3c0d27bd6b9d5dad974c3'), ''),
  ).toThrow(/EXCLUSIONS_KEY/));

it('refuses exclusions under another key', () =>
  expect(() =>
    parseExclusions(
      exclusionsText('46659e715f4762d840a82ccbd601b7f7abf95818cdb3c0d27bd6b9d5dad974c3'),
      'another-key-of-more-than-thirty-two-bytes',
    ),
  ).toThrow(/does not match/));

it('refuses a key shorter than 32 bytes', () =>
  expect(() =>
    parseExclusions(exclusionsText('46659e715f4762d840a82ccbd601b7f7abf95818cdb3c0d27bd6b9d5dad974c3'), 'short-key'),
  ).toThrow(/at least 32 bytes/));

it('refuses v2 exclusions without a keyCheck', () => {
  const text = JSON.stringify({
    schemaVersion: 2,
    hashes: ['46659e715f4762d840a82ccbd601b7f7abf95818cdb3c0d27bd6b9d5dad974c3'],
  });
  expect(() => parseExclusions(text, key)).toThrow(ExclusionsKeyError);
  expect(() => parseExclusions(text, key)).toThrow(/no keyCheck/);
});

it('reads an exclusions file without entries without a key', () =>
  expect(parseExclusions(exclusionsText(), '').has('gh.acme.market')).toBe(false));
