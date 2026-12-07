import { recordContracts } from '@directory/contracts';
import { expect, test } from 'vitest';
import blockSecrets from '../fixtures/data/v1/records/hook/gh.guard-rails.block-secrets.json' with { type: 'json' };
import catalog from '../fixtures/data/v1/records/marketplace/gh.example-org.plugins.json' with { type: 'json' };
import releaseNotes from '../fixtures/data/v1/records/plugin/gh.acme-labs.release-notes.json' with { type: 'json' };
import pdfForms from '../fixtures/data/v1/records/skill/gh.example-org.skills.pdf-forms.json' with { type: 'json' };
import sqlReview from '../fixtures/data/v1/records/skill/gh.example-org.skills.sql-review.json' with { type: 'json' };
import { codeUse } from './code-use.ts';

test('reads a skill with scripts and a command hook as running code, a skill without scripts as instructions only', () => {
  expect(codeUse(recordContracts.skill.parse(pdfForms))).toBe('runs-code');
  expect(codeUse(recordContracts.hook.parse(blockSecrets))).toBe('runs-code');
  expect(codeUse(recordContracts.skill.parse(sqlReview))).toBe('instructions-only');
  expect(codeUse(recordContracts.marketplace.parse(catalog))).toBeUndefined();
});

test('reads a plugin by its MCP servers, and one with skills and no code signal as not known', () => {
  const plugin = recordContracts.plugin.parse(releaseNotes);
  expect(codeUse(plugin)).toBe('runs-code');
  const withoutServers = { ...plugin.components, mcpServersByTransport: {} };
  expect(codeUse({ ...plugin, components: withoutServers })).toBe('unknown');
  expect(codeUse({ ...plugin, components: { ...withoutServers, skills: 0, commands: 0 } })).toBe('instructions-only');
});
