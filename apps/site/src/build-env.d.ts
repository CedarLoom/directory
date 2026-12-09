interface ImportMetaEnv {
  /** Stars and forks of the Directory's repository, read once per build by scripts/repo-facts.ts. */
  readonly REPO_FACTS?: { readonly stars?: number; readonly forks?: number };
  /** The most serious safety flags of each listed item with any, by `kind/id`, read by scripts/flag-summaries.ts. */
  readonly FLAG_SUMMARIES: Readonly<Record<string, import('./flag-severity.ts').TopSeverity>>;
  /** The information labels of each listed item with any, by `kind/id`, read by scripts/flag-summaries.ts. */
  readonly ITEM_LABELS: Readonly<Record<string, readonly import('./data-types.ts').Flag[]>>;
  /** Whether each listed item runs code, by `kind/id`, from src/code-use.ts. */
  readonly CODE_USES: Readonly<Record<string, import('./data-types.ts').CodeUse>>;
  /** Public skills.sh install and Hot figures for matched skills, by `skill/<id>`, read from index.json at build time. */
  readonly SKILL_INSTALLS: Readonly<Record<string, import('./data-types.ts').SkillInstalls>>;
  /** The rows of each front page tile, selected once per build by src/home/front-tiles.ts. */
  readonly FRONT_TILES: import('./home/front-tiles.ts').FrontTiles;
  /** The related items of each listed item with any, by `kind/id`, from src/item/related-items.ts; read only by the item loader, so a page opened directly does not load it. */
  readonly RELATED_ITEMS: Readonly<Record<string, readonly import('./item/related-items.ts').RelatedItem[]>>;
  /** `true` when the build shows the fixture data, as no collected data is published yet. */
  readonly VITE_FIXTURE_DATA?: string;
}
