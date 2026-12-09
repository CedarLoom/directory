import { expect, it } from 'vitest';
import { agentTools } from './agent-analyzer.ts';
import { readFrontmatter } from '@directory/scoring';

const read = (tools: string) => agentTools(readFrontmatter(`---\nname: shell\n${tools}\n---\nRun.\n`));

it('reads an empty tools field as not set', () => {
  expect(read('tools:')).toEqual({ toolsDeclared: false, toolClasses: [] });
});

it('reads Bash in a tools list that holds a comment or spans lines', () => {
  const bash = { toolsDeclared: true, toolClasses: ['read', 'bash'] };
  expect([
    read('tools:\n  # shell access\n  - Read\n  - Bash'),
    read('tools: # shell access\n  - Read\n  - Bash'),
    read('tools: [Read,\n  Bash]'),
  ]).toEqual([bash, bash, bash]);
});
