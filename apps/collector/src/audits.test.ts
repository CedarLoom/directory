import { expect, it } from 'vitest';
import audit from '../../../packages/contracts/fixtures/audit.json' with { type: 'json' };
import auditRun from '../../../packages/contracts/fixtures/audit-run.json' with { type: 'json' };
import { latestAuditRun, parseAudits } from './audits.ts';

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

it('picks the newest pass record under runs/*.json by startedAt and returns undefined when none exists', () => {
  const earlier = {
    ...auditRun,
    startedAt: '2026-12-15T09:37:45.001Z',
    endedAt: '2026-12-15T09:46:01.953Z',
    costUsd: 1.16,
  };
  const newer = {
    ...auditRun,
    startedAt: '2026-12-15T11:39:02.170Z',
    endedAt: '2026-12-15T11:53:19.069Z',
    costUsd: 1.12,
  };
  const files = new Map([
    ['runs/2026-12-15T11-39-02Z-all.json', JSON.stringify(newer)],
    ['runs/2026-12-15T09-37-45Z-all.json', JSON.stringify(earlier)],
    ['skill/gh.example-org.skills.pdf-forms.json', JSON.stringify(audit)],
    ['LICENSE', 'MIT License'],
  ]);
  expect([latestAuditRun(files), latestAuditRun(new Map([['LICENSE', 'MIT License']]))]).toEqual([newer, undefined]);
});
