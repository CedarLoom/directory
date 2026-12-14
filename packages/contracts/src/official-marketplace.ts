// The official Claude Code plugin catalog and the official Codex plugin catalog.
const officialMarketplaces: readonly string[] = ['gh.anthropics.claude-plugins-official', 'gh.openai.plugins'];

/** Whether an official marketplace lists the item: an index row is `listedOfficial` when its record's `listedIn` holds one. */
export const listedOfficially = (listedIn: readonly string[]): boolean =>
  officialMarketplaces.some((id) => listedIn.includes(id));
