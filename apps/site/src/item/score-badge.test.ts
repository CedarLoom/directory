import { describe, expect, it } from 'vitest';
import { scoreBadge } from './score-badge.ts';

describe('scoreBadge', () => {
  it('shows the score total and rubric version, and names both with the escaped item name in its title', () => {
    const svg = scoreBadge({
      name: 'Tom & <Jerry>',
      score: { rubric: { kind: 'skill', version: '1.2.0' }, total: 82.46, parts: [] },
    });
    const title = /<title>(.*)<\/title>/.exec(svg)?.[1];
    expect(title).toContain('Tom &amp; &lt;Jerry&gt;');
    expect(title).toContain('82.5');
    expect(title).toContain('1.2.0');
    expect(svg).toMatch(/>[^<]*82\.5[^<]*1\.2\.0[^<]*<\/text>/);
  });
});
