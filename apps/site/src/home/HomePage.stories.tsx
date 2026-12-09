import type { Meta, StoryObj } from '@storybook/react-vite';
import { runMeta } from '../meta-data.ts';
import { HomePage } from './HomePage.tsx';

const plugin = { kind: 'plugin', id: 'gh.example-org.plugins.code-review', name: 'code-review' } as const;
const skill = { kind: 'skill', id: 'gh.example-org.skills.sql-review', name: 'sql-review' } as const;
const pdfSkill = { kind: 'skill', id: 'gh.example-org.skills.pdf-forms', name: 'pdf-forms' } as const;
const brainstormSkill = {
  kind: 'skill',
  id: 'gh.quiet-coder.brainstorm-skill.brainstorm',
  name: 'brainstorm',
} as const;
const guideSkill = { kind: 'skill', id: 'gh.example-org.plugins', name: 'plugins-guide' } as const;
const mcpServer = {
  kind: 'mcp-server',
  id: 'io.github.acme-labs.issue-tracker',
  name: 'io.github.acme-labs/issue-tracker',
} as const;

const meta = {
  component: HomePage,
  args: {
    meta: runMeta,
    tiles: {
      fromMakers: [plugin, skill],
      popularSkills: [
        { ...pdfSkill, installs: 124_500 },
        { ...brainstormSkill, installs: 48_200 },
        { ...guideSkill, installs: 19_800 },
      ],
      trendingSkills: [
        { ...pdfSkill, installs24h: 3420 },
        { ...brainstormSkill, installs24h: 1950 },
        { ...guideSkill, installs24h: 840 },
      ],
      hotSkills: [
        { ...pdfSkill, change: 85 },
        { ...brainstormSkill, change: 42 },
        { ...guideSkill, change: 18 },
      ],
      rising: [
        { ...skill, gain: 95 },
        { ...plugin, gain: 37 },
        { ...mcpServer, gain: 21 },
      ],
      safety: [
        { ...skill, flagCount: 1, top: { severity: 'high', count: 1 } },
        { ...plugin, flagCount: 2, top: { severity: 'medium', count: 2 } },
        { ...mcpServer, flagCount: 1, top: { severity: 'medium', count: 1 } },
      ],
      new: [
        { ...mcpServer, listed: '2026-11-15', score: 100 },
        { ...skill, listed: '2026-11-12', score: 93.2 },
        { ...plugin, listed: '2026-11-10' },
      ],
      movers: [
        { ...plugin, change: 9 },
        { ...mcpServer, change: -6 },
        { ...skill, change: 5 },
      ],
      releases: [
        { ...plugin, tag: 'v1.2.0', date: '2026-11-14' },
        { ...skill, tag: 'v0.4.1', date: '2026-11-09' },
        { ...mcpServer, tag: 'v3.0.0', date: '2026-11-03' },
      ],
      top: [
        { ...mcpServer, score: 100 },
        { ...skill, score: 93.2 },
        { ...plugin, score: 87.6 },
      ],
    },
  },
} satisfies Meta<typeof HomePage>;

export default meta;

type Story = StoryObj<typeof meta>;

export const EveryTile: Story = {};

export const WhileDataIsCollected: Story = {
  args: {
    tiles: {
      fromMakers: [],
      popularSkills: [],
      trendingSkills: [],
      hotSkills: [],
      rising: [],
      safety: [],
      new: [],
      movers: [],
      releases: [],
      top: [],
    },
  },
};
