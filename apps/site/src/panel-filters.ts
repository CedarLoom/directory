import { defaultSearch, type ListFilters } from './list-search.ts';

/** The fields of the Filters panel at their defaults; the search field and the board switcher stand outside it. */
export const clearedPanelFilters = {
  tag: defaultSearch.tag,
  category: defaultSearch.category,
  agent: defaultSearch.agent,
  license: defaultSearch.license,
  maintenance: defaultSearch.maintenance,
  code: defaultSearch.code,
  scoreMin: defaultSearch.scoreMin,
  scoreMax: defaultSearch.scoreMax,
  starsMin: defaultSearch.starsMin,
  starsMax: defaultSearch.starsMax,
  gainMin: defaultSearch.gainMin,
  noFlags: defaultSearch.noFlags,
  official: defaultSearch.official,
  makers: defaultSearch.makers,
} satisfies Partial<ListFilters>;

type PanelKey = keyof typeof clearedPanelFilters;

// `Object.keys` types the keys as strings; each is one of the panel's.
const panelKeys = Object.keys(clearedPanelFilters).filter((key): key is PanelKey => key in clearedPanelFilters);

/** The filters of the panel that are set: each chosen option of a choice, and each other field off its default. */
export function activePanelFilterCount(filters: ListFilters): number {
  return panelKeys.reduce((count, key) => {
    const value = filters[key];
    if (Array.isArray(value)) return count + new Set(value).size;
    return value === clearedPanelFilters[key] ? count : count + 1;
  }, 0);
}
