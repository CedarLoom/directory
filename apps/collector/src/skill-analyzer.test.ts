import { expect, it } from 'vitest';
import { analyzeSkill } from './skill-analyzer.ts';

const skill = (frontmatter: string) => `---\n${frontmatter}\n---\nSteps.\n`;

it.each([
  ['name: pdf-tools\ndescription: Fill PDF forms.', true],
  ['name: pdf-tools\ndescription: Fill PDF forms.\nargument-hint: <file>\ndisable-model-invocation: true', true],
  ['name: PDF Tools\ndescription: Fill PDF forms.', true],
  ['name: pdf-tools', false],
  ['description: Fill PDF forms.', false],
  ['name: pdf-tools\ndescription: ""', false],
])('reads %j as a skill Codex reads: %j', (frontmatter, readable) =>
  expect(analyzeSkill(skill(frontmatter)).codexSupport).toBe(readable),
);
