import { describe, expect, it } from 'vitest';
import { scoreBadge } from './score-badge.ts';

describe('scoreBadge', () => {
  it('shows the score total and rubric version, and names both with the item in its title', () => {
    const svg = scoreBadge({
      name: 'Tom & <Jerry>',
      score: { rubric: { kind: 'skill', version: '1.2.0' }, total: 82.46, parts: [] },
    });
    expect(svg).toContain(
      '<title>Tom &amp; &lt;Jerry&gt;: score 82.5 of 100 in the CedarLoom Directory, rubric skill 1.2.0</title>',
    );
    expect(svg).toContain('>82.5/100 · rubric 1.2.0</text>');
  });
});
