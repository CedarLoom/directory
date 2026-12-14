import { versionLabel } from '@directory/contracts';
import { z } from 'zod';
import { namesDatedModel } from './dated-models.ts';
import { bodyLines, listingTokens, readFrontmatter, textField, tokenEstimate } from './frontmatter.ts';
import { isLicenseValue } from './license-value.ts';

const kebabCase = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Lowercase letters, digits and single hyphens, up to 64 characters. */
function validName(name: string | undefined): boolean {
  return name !== undefined && name.length <= 64 && kebabCase.test(name);
}

/** The signals a SKILL.md decides on its own; the name must also match the skill's folder, where it has one. */
export function skillFileSignals(text: string, folderName: string | undefined) {
  const frontmatter = readFrontmatter(text);
  const declaredName = textField(frontmatter, 'name');
  const declaredLicense = textField(frontmatter, 'license');
  return {
    nameValid: validName(declaredName) && (folderName === undefined || declaredName === folderName),
    descriptionLength: textField(frontmatter, 'description')?.length ?? 0,
    bodyLines: bodyLines(frontmatter),
    licenseField: declaredLicense !== undefined && isLicenseValue(declaredLicense),
    noDatedModels: !namesDatedModel(text),
    listingTokens: listingTokens(frontmatter, 'skill'),
    bodyTokens: tokenEstimate(frontmatter).body,
  };
}

/** The keys of plugin.json the file signals read. */
interface ManifestFields {
  name?: unknown;
  version?: unknown;
  description?: unknown;
  author?: unknown;
  repository?: unknown;
  homepage?: unknown;
  license?: unknown;
}

const text = z.string().min(1);
const filled = (value: unknown): boolean => text.safeParse(value).success;
const namedAuthor = z.object({ name: text });

/**
 * The signals plugin.json decides on its own, with the name from elsewhere, such as a marketplace entry, when the
 * manifest names none. `manifestFields` counts version, description, author, repository or homepage, and license: each
 * given with a value, the license read like a skill's license field.
 */
export function pluginFileSignals(manifest: ManifestFields, fallbackName: string | undefined) {
  return {
    manifestFields: [
      versionLabel.safeParse(manifest.version).success,
      filled(manifest.description),
      filled(manifest.author) || namedAuthor.safeParse(manifest.author).success,
      filled(manifest.repository) || filled(manifest.homepage),
      typeof manifest.license === 'string' && isLicenseValue(manifest.license),
    ].filter(Boolean).length,
    nameValid: validName(typeof manifest.name === 'string' ? manifest.name : fallbackName),
  };
}
