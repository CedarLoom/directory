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

// Ported from the static scan of https://github.com/NoDawnYet/skill-safety-check (MIT). Joiners and direction marks stay out: emoji and right-to-left text use them.
// Zero-width space, invisible operators, a byte order mark after the start, bidirectional embeddings, overrides and isolates, and tag characters.
const hiddenUnicode = /[\u200B\u2060-\u2064\u202A-\u202E\u2066-\u2069\u{E0000}-\u{E007F}]|(?<!^)\uFEFF/u;
// A download piped into a shell, in POSIX shells or PowerShell.
const pipeToShell =
  /\b(?:curl|wget|iwr|irm|Invoke-WebRequest|Invoke-RestMethod)\b[^\n|]{0,200}\|\s*(?:sudo\s+)?(?:bash|zsh|sh)\b|\|\s*iex\b/i;
const permissionBypass = /--dangerously-skip-permissions|\bbypassPermissions\b/;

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
    hiddenUnicode: hiddenUnicode.test(text),
    pipeToShell: pipeToShell.test(text),
    permissionBypass: permissionBypass.test(text),
  };
}
