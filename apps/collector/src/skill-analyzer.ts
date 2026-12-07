import {
  bodyLines,
  type Frontmatter,
  frontmatterFields,
  mapValue,
  nameFields,
  readFrontmatter,
  textField,
  tokenEstimate,
} from './frontmatter.ts';
import { toolClasses, unrestrictedBash } from './tool-classes.ts';

/** The tool classes a skill's `allowed-tools` field names. */
export const skillToolClasses = (frontmatter: Frontmatter) => toolClasses(frontmatter.fields.get('allowed-tools'));

// Codex asks only this of a skill: "The SKILL.md file must include name and description." https://learn.chatgpt.com/docs/build-skills
const codexReadable = (frontmatter: Frontmatter): boolean =>
  textField(frontmatter, 'name') !== undefined && textField(frontmatter, 'description') !== undefined;

// The YAML true or the strings "true" and "1", as the skills CLI reads `metadata.internal`: https://github.com/vercel-labs/skills/blob/main/docs/creating-skills.md
const internalValue = /^(?:true|True|TRUE|"true"|'true'|"1"|'1')(?:[ \t]+#.*)?$/s;

/** A SKILL.md whose `metadata.internal` hides the skill from the skills CLI's discovery. */
export const internalSkill = (text: string): boolean =>
  internalValue.test(mapValue(text, 'metadata', 'internal') ?? '');

/** The facts of a SKILL.md; its name and license are read, its description and body are only counted. */
export function analyzeSkill(text: string) {
  const frontmatter = readFrontmatter(text);
  return {
    ...nameFields(frontmatter),
    declaredLicense: textField(frontmatter, 'license'),
    descriptionLength: textField(frontmatter, 'description')?.length ?? 0,
    frontmatterFields: frontmatterFields(frontmatter),
    bodyLines: bodyLines(frontmatter),
    tokens: tokenEstimate(frontmatter),
    allowedTools: skillToolClasses(frontmatter),
    unrestrictedBash: unrestrictedBash(frontmatter.fields.get('allowed-tools')),
    codexSupport: codexReadable(frontmatter),
  };
}
