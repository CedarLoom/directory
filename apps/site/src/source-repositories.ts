/** The repositories behind each source the collector reads, by source id and GitHub owner and name. */
export const sourceRepositories: Readonly<Record<string, readonly string[]>> = {
  'official-marketplace': ['anthropics/claude-plugins-official'],
  'community-marketplace': ['anthropics/claude-plugins-community', 'anthropics/healthcare'],
  'anthropic-marketplaces': [
    'anthropics/skills',
    'anthropics/knowledge-work-plugins',
    'anthropics/life-sciences',
    'anthropics/claude-for-legal',
    'anthropics/financial-services',
  ],
  'mcp-registry': ['modelcontextprotocol/registry'],
};
