import { expect, it } from 'vitest';
import audit from '../../../packages/contracts/fixtures/audit.json' with { type: 'json' };
import { parseAudits } from './audits.ts';

it('reads an audit at the path its kind and id name, refuses one at another path and skips other files', () => {
  const text = JSON.stringify(audit);
  const files = (path: string) =>
    new Map([
      [path, text],
      ['LICENSE', 'MIT License'],
    ]);
  expect([...parseAudits(files('skill/gh.example-org.skills.pdf-forms.json')).keys()]).toEqual([
    'skill/gh.example-org.skills.pdf-forms',
  ]);
  expect(() => parseAudits(files('plugin/gh.example-org.skills.pdf-forms.json'))).toThrow(
    'audits/plugin/gh.example-org.skills.pdf-forms.json holds another kind or id',
  );
});
