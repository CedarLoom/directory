import { expect, it } from 'vitest';
import audit from '../../../packages/contracts/fixtures/audit.json' with { type: 'json' };
import { parseAudits } from './audits.ts';

it('reads an audit at the path its kind and id name and refuses one at another path', () => {
  const text = JSON.stringify(audit);
  expect([...parseAudits(new Map([[`skill/${audit.id}.json`, text]])).keys()]).toEqual([`skill/${audit.id}`]);
  expect(() => parseAudits(new Map([[`plugin/${audit.id}.json`, text]]))).toThrow(
    `audits/plugin/${audit.id}.json holds another kind or id`,
  );
});
