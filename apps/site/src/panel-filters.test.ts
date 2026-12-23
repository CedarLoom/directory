import { describe, expect, it } from 'vitest';
import { listSearch } from './list-search.ts';
import { activePanelFilterCount, clearedPanelFilters } from './panel-filters.ts';

describe('activePanelFilterCount', () => {
  it('counts each chosen option and each set field of the panel, but not the search text or the board', () => {
    const search = listSearch.parse({
      q: 'review',
      board: 'all-time',
      tag: 'testing',
      agent: ['claude-code', 'codex'],
      license: ['permissive'],
      scoreMin: 0,
      gainMin: -5,
      official: true,
    });
    expect(activePanelFilterCount(search)).toBe(7);
  });

  it('counts an option given twice in the address once', () => {
    const search = listSearch.parse({ agent: ['codex', 'codex'] });
    expect(activePanelFilterCount(search)).toBe(1);
  });

  it('clearing the panel leaves no filter of it set and keeps the search text and the board', () => {
    const search = listSearch.parse({ q: 'review', board: 'all-time', tag: 'testing', starsMax: 10, noFlags: true });
    const cleared = { ...search, ...clearedPanelFilters };
    expect(activePanelFilterCount(cleared)).toBe(0);
    expect(cleared.q).toBe('review');
    expect(cleared.board).toBe('all-time');
  });
});
