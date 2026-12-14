import { defaultSearch, type ListFilters } from './list-search.ts';

/** The fields of the Filters panel at their defaults; the search field and the board switcher stand outside it. */
export const clearedPanelFilters = {
  tag: defaultSearch.tag,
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
} satisfies Partial<ListFilters>;

/** The filters of the panel that are set: each chosen option of a choice, and each other field off its default. */
export function activePanelFilterCount(filters: ListFilters): number {
  const { tag, agent, license, maintenance, code, noFlags, official } = filters;
  const bounds = [filters.scoreMin, filters.scoreMax, filters.starsMin, filters.starsMax, filters.gainMin];
  const set = [tag !== '', noFlags, official, ...bounds.map((bound) => bound !== undefined)];
  return agent.length + license.length + maintenance.length + code.length + set.filter(Boolean).length;
}
