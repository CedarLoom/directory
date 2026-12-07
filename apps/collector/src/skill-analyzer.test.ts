import { expect, it } from 'vitest';
import { analyzeSkill, internalSkill } from './skill-analyzer.ts';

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

it.each([
  ['metadata:\n  internal: true', true],
  ['metadata:\n  tags:\n    - draft\n\n  internal: "1" # hidden', true],
  ["metadata:\n  internal: 'true'", true],
  ['metadata:\n  internal: 1', false],
  ['metadata:\n  internal: false', false],
  ['metadata:\n  nested:\n    internal: true', false],
  ['metadata:\ninternal: true', false],
])('reads %j as an internal skill: %j', (frontmatter, internal) =>
  expect(internalSkill(skill(`name: draft\n${frontmatter}`))).toBe(internal),
);
