import { makersAdapter } from './makers.ts';
import { codexFormat, marketplaceAdapter } from './marketplace-adapter.ts';
import type { SourceAdapter } from './source-adapter.ts';

/**
 * The official, community and Anthropic topic marketplaces of Claude Code, the official one of Codex and the makers'
 * own, read through the GitHub contents API.
 */
export const sourceAdapters: readonly SourceAdapter[] = [
  marketplaceAdapter('official-marketplace', [{ owner: 'anthropics', repo: 'claude-plugins-official' }]),
  marketplaceAdapter('community-marketplace', [
    { owner: 'anthropics', repo: 'claude-plugins-community' },
    { owner: 'anthropics', repo: 'healthcare' },
  ]),
  marketplaceAdapter('anthropic-marketplaces', [
    { owner: 'anthropics', repo: 'skills' },
    { owner: 'anthropics', repo: 'knowledge-work-plugins' },
    { owner: 'anthropics', repo: 'life-sciences' },
    { owner: 'anthropics', repo: 'claude-for-legal' },
    { owner: 'anthropics', repo: 'financial-services' },
  ]),
  marketplaceAdapter('codex-marketplace', [{ owner: 'openai', repo: 'plugins' }], codexFormat),
  makersAdapter,
];
