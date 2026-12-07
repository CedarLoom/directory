interface ImportMetaEnv {
  /** Stars and forks of the Directory's repository, read once per build by scripts/repo-facts.ts. */
  readonly REPO_FACTS?: { readonly stars?: number; readonly forks?: number };
  /** The most serious counted flags of each listed item with any, by `kind/id`, read by scripts/flag-summaries.ts. */
  readonly FLAG_SUMMARIES: Readonly<Record<string, import('./flag-severity.ts').TopSeverity>>;
  /** Whether each listed item other than a catalog runs code, by `kind/id`, from src/code-use.ts. */
  readonly CODE_USES: Readonly<Record<string, import('./data-types.ts').CodeUse>>;
  /** The rows of each front page tile, selected once per build by src/home/front-tiles.ts. */
  readonly FRONT_TILES: import('./home/front-tiles.ts').FrontTiles;
  /** The plugin each marketplace without a catalog page is shown as, by marketplace id, from src/moved-catalogs.ts. */
  readonly MOVED_CATALOGS: Readonly<Record<string, string>>;
  /** `true` when the build shows the fixture data, as no collected data is published yet. */
  readonly VITE_FIXTURE_DATA?: string;
}
