import { pluginRecord } from '@directory/contracts';
import { expect, it } from 'vitest';
import fixture from '../../../packages/contracts/fixtures/records/plugin.json' with { type: 'json' };
import { flagSummaries, itemLabels } from './flag-summaries.ts';

const scoredBy = (version: string, flags: string[]) =>
  pluginRecord.parse({ ...fixture, flags, score: { ...fixture.score, rubric: { kind: 'plugin', version } } });

it('counts only the flags the scoring rubric takes points off for and lists the others as labels', () => {
  const records = [
    scoredBy('3.0.0', ['hook-shell-command', 'bin-executables', 'unpinned-source']),
    { ...scoredBy('3.0.0', ['mcp-remote']), id: 'gh.example-org.plugins.labels-only' },
    { ...scoredBy('2.0.0', ['hook-shell-command']), id: 'gh.example-org.plugins.older' },
  ];
  expect({ summaries: flagSummaries(records), labels: itemLabels(records) }).toEqual({
    summaries: {
      'plugin/gh.example-org.plugins.code-review': { severity: 'high', count: 1 },
      'plugin/gh.example-org.plugins.older': { severity: 'medium', count: 1 },
    },
    labels: {
      'plugin/gh.example-org.plugins.code-review': ['hook-shell-command', 'bin-executables'],
      'plugin/gh.example-org.plugins.labels-only': ['mcp-remote'],
    },
  });
});
