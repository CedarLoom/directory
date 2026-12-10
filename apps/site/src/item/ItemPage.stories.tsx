import type { Meta, StoryObj } from '@storybook/react-vite';
import { type Item, loadItem } from '../item-data.ts';
import { runMeta } from '../meta-data.ts';
import type { Kind } from '../data-types.ts';
import { ItemPage } from './ItemPage.tsx';

async function fixtureItem(kind: Kind, id: string): Promise<Item> {
  const item = await loadItem(kind, id);
  if (item === undefined) throw new Error(`No fixture ${kind}/${id}`);
  return item;
}

// A plugin with two information labels, an evals note and a rubric change in its score history.
const plugin = await fixtureItem('plugin', 'gh.example-org.plugins.code-review');
// An MCP server: a registry link and no stars.
const mcpServer = await fixtureItem('mcp-server', 'io.github.example-org.weather');
// A skill with frontmatter only: its token points are gated on a body, and its score history holds a measurement error.
const emptySkill = await fixtureItem('skill', 'gh.quiet-coder.brainstorm-skill.brainstorm');
// A skill not listed on skills.sh, showing the item page without skills.sh install facts.
const plainSkill = await fixtureItem('skill', 'gh.example-org.skills.sql-review');

/** The skill with the file and line its line check's flag matched. */
function withFlagLine({ record, ...item }: Item): Item {
  if (record.kind !== 'skill') throw new Error(`${record.id} is no skill`);
  const flagLines = [{ flag: 'remote-instruction' as const, file: 'SKILL.md', line: 12 }];
  return { ...item, record: { ...record, schemaVersion: 9, flags: ['remote-instruction'], flagLines } };
}

const meta = {
  component: ItemPage,
  args: { item: plugin, runAt: runMeta.runAt },
} satisfies Meta<typeof ItemPage>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Plugin: Story = {};

export const McpServer: Story = { args: { item: mcpServer } };

export const EmptySkillAndMeasurementError: Story = { args: { item: emptySkill } };

export const SkillWithoutSkillsSh: Story = { args: { item: plainSkill } };

export const SkillWithFlagLine: Story = { args: { item: withFlagLine(plainSkill) } };
