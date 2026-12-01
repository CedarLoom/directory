import {
  bodyLines,
  type Frontmatter,
  frontmatterFields,
  nameFields,
  readFrontmatter,
  textField,
  tokenEstimate,
} from './frontmatter.ts';
import { validName } from './item-signals.ts';
import { toolClasses, unrestrictedBash } from './tool-classes.ts';

/** The fields the Agent Skills specification defines, https://agentskills.io/specification. */
const specFields: ReadonlySet<string> = new Set([
  'name',
  'description',
  'license',
  'compatibility',
  'metadata',
  'allowed-tools',
]);

/** The tool classes a skill's `allowed-tools` field names. */
export const skillToolClasses = (frontmatter: Frontmatter) => toolClasses(frontmatter.fields.get('allowed-tools'));

/** A valid name that matches the skill's folder where it has one. */
function specName(frontmatter: Frontmatter, folderName: string | undefined): boolean {
  const name = textField(frontmatter, 'name');
  return validName(name) && (folderName === undefined || name === folderName);
}

/**
 * The frontmatter follows the Agent Skills specification, the skill format Codex reads: a valid name, a description of
 * 1 to 1024 characters, a compatibility of at most 500 and no other field.
 */
function followsSpec(frontmatter: Frontmatter, folderName: string | undefined): boolean {
  const description = textField(frontmatter, 'description')?.length ?? 0;
  const compatibility = frontmatter.fields.get('compatibility');
  return (
    specName(frontmatter, folderName) &&
    description > 0 &&
    description <= 1024 &&
    (compatibility === undefined || (typeof compatibility === 'string' && compatibility.length <= 500)) &&
    [...frontmatter.fields.keys()].every((key) => specFields.has(key))
  );
}

/**
 * The facts of a SKILL.md in the folder `folderName`, undefined for a skill without its own folder; its name and license
 * are read, its description and body are only counted.
 */
export function analyzeSkill(text: string, folderName: string | undefined) {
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
    codexSupport: followsSpec(frontmatter, folderName),
  };
}
