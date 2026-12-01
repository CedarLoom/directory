import { expect, it } from 'vitest';
import { analyzeSkill } from './skill-analyzer.ts';

const skill = (frontmatter: string) => `---\n${frontmatter}\n---\nSteps.\n`;

it.each([
  ['name: pdf-tools\ndescription: Fill PDF forms.\nlicense: MIT\nallowed-tools: Read', 'pdf-tools', true],
  ['name: pdf-tools\ndescription: Fill PDF forms.\nmetadata:\n  author: x', undefined, true],
  ['name: pdf-tools\ndescription: Fill PDF forms.\nmodel: opus', 'pdf-tools', false],
  ['name: pdf-tools\ndescription: Fill PDF forms.', 'pdf', false],
  ['name: PDF-Tools\ndescription: Fill PDF forms.', undefined, false],
  ['name: pdf--tools\ndescription: Fill PDF forms.', undefined, false],
  ['name: pdf-tools', undefined, false],
  [`name: pdf-tools\ndescription: ${'d'.repeat(1025)}`, undefined, false],
  [`name: pdf-tools\ndescription: x\ncompatibility: ${'c'.repeat(501)}`, undefined, false],
])('reads %j in the folder %j as following the Agent Skills specification: %j', (frontmatter, folder, follows) =>
  expect(analyzeSkill(skill(frontmatter), folder).codexSupport).toBe(follows),
);
