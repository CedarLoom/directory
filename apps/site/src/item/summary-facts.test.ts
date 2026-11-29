import { expect, test } from 'vitest';
import { summaryFacts } from './summary-facts.ts';

test('reads an item in the official marketplace as listed, without counting its listing as a flag', () => {
  const facts = summaryFacts({
    license: { spdx: 'MIT', source: 'github-detected', class: 'permissive' },
    listedIn: ['gh.anthropics.claude-plugins-official', 'gh.example-org.market'],
    flags: ['listed-official-marketplace', 'unpinned-source'],
  });
  expect(facts).toEqual({ licenseClass: 'permissive', listedOfficial: true, flagCount: 1 });
});

test('reads an item only in another marketplace as not listed', () => {
  const facts = summaryFacts({
    license: { source: 'manifest', class: 'none', withheld: true },
    listedIn: ['gh.example-org.market'],
    flags: [],
  });
  expect(facts).toEqual({ licenseClass: 'withheld', listedOfficial: false, flagCount: 0 });
});
