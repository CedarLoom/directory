import type { Meta, StoryObj } from '@storybook/react-vite';
import { runMeta } from '../meta-data.ts';
import { HomePage } from './HomePage.tsx';

const plugin = { kind: 'plugin', id: 'gh.example-org.plugins.code-review', name: 'code-review' } as const;
const skill = { kind: 'skill', id: 'gh.example-org.skills.sql-review', name: 'sql-review' } as const;
const releaseNotes = { kind: 'plugin', id: 'gh.acme-labs.release-notes', name: 'release-notes' } as const;

const meta = {
  component: HomePage,
  args: {
    meta: runMeta,
    tiles: {
      fromMakers: [plugin, skill],
      top: [
        { ...releaseNotes, score: 100 },
        { ...skill, score: 93.2 },
        { ...plugin, score: 87.6 },
      ],
      stars: [
        { ...skill, stars: 3020 },
        { ...releaseNotes, stars: 1290 },
        { ...plugin, stars: 412 },
      ],
      complements: [
        { ...releaseNotes, score: 82.8 },
        { ...skill, score: 82.5 },
        { ...plugin, score: 76.1 },
      ],
      rising: [
        { ...skill, gain: 95 },
        { ...plugin, gain: 37 },
        { ...releaseNotes, gain: 21 },
      ],
      safety: [
        { ...skill, flagCount: 1, top: { severity: 'high', count: 1 } },
        { ...plugin, flagCount: 2, top: { severity: 'medium', count: 2 } },
        { ...releaseNotes, flagCount: 1, top: { severity: 'medium', count: 1 } },
      ],
      new: [
        { ...releaseNotes, listed: '2026-11-15', score: 100 },
        { ...skill, listed: '2026-11-12', score: 93.2 },
        { ...plugin, listed: '2026-11-10' },
      ],
      gainers: [
        { ...plugin, change: 9 },
        { ...releaseNotes, change: 7 },
        { ...skill, change: 5 },
      ],
      losers: [
        { ...skill, change: -12 },
        { ...releaseNotes, change: -6 },
        { ...plugin, change: -5 },
      ],
      releases: [
        { ...plugin, tag: 'v1.2.0', date: '2026-11-14' },
        { ...skill, tag: 'v0.4.1', date: '2026-11-09' },
        { ...releaseNotes, tag: 'v3.0.0', date: '2026-11-03' },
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
      rising: [],
      safety: [],
      new: [],
      gainers: [],
      losers: [],
      stars: [],
      complements: [],
      releases: [],
      top: [],
    },
  },
};
