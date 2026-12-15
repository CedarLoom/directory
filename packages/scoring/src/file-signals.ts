import { versionLabel } from '@directory/contracts';
import { z } from 'zod';
import { exampleBlocks, saysWhenToUse, statesLimits, stepCount } from './content-signals.ts';
import { namesDatedModel } from './dated-models.ts';
import {
  bodyLines,
  type Frontmatter,
  listingTokens,
  readFrontmatter,
  textField,
  tokenEstimate,
} from './frontmatter.ts';
import { isLicenseValue } from './license-value.ts';
import { type FolderEntry, shippedFiles } from './missing-files.ts';

const kebabCase = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Lowercase letters, digits and single hyphens, up to 64 characters. */
function validName(name: string | undefined): boolean {
  return name !== undefined && name.length <= 64 && kebabCase.test(name);
}

/** The text a host reads to pick the file: its description, with `when_to_use` appended. */
export const pickingText = (frontmatter: Frontmatter): string =>
  [textField(frontmatter, 'description'), textField(frontmatter, 'when_to_use')].filter(Boolean).join(' ');

// A body this short needs no separate files to load on demand.
const shortBody = 200;

/**
 * The signals a SKILL.md decides on its own; the name must also match the skill's folder, where it has one, and
 * `progressiveDisclosure` needs the folder's entries, as it counts links to files the folder ships.
 */
export function skillFileSignals(text: string, folderName: string | undefined, entries?: readonly FolderEntry[]) {
  const frontmatter = readFrontmatter(text);
  const declaredName = textField(frontmatter, 'name');
  const declaredLicense = textField(frontmatter, 'license');
  const lines = bodyLines(frontmatter);
  return {
    nameValid: validName(declaredName) && (folderName === undefined || declaredName === folderName),
    descriptionLength: textField(frontmatter, 'description')?.length ?? 0,
    bodyLines: lines,
    licenseField: declaredLicense !== undefined && isLicenseValue(declaredLicense),
    noDatedModels: !namesDatedModel(text),
    listingTokens: listingTokens(frontmatter, 'skill'),
    bodyTokens: tokenEstimate(frontmatter).body,
    whenToUse: saysWhenToUse(pickingText(frontmatter)),
    exampleBlocks: exampleBlocks(frontmatter.body),
    stepCount: stepCount(frontmatter.body),
    limits: statesLimits(frontmatter.body),
    ...(entries === undefined
      ? {}
      : { progressiveDisclosure: lines <= shortBody || shippedFiles(text, entries).length >= 2 }),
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

/** The keys of orca-plugin.json the file signals read (https://github.com/stablyai/orca/blob/main/docs/reference/plugin-manifest.md). */
interface OrcaManifestFields {
  id?: unknown;
  name?: unknown;
  version?: unknown;
  description?: unknown;
  license?: unknown;
  engines?: unknown;
}

const orcaEngines = z.object({ orca: z.string().regex(/^>=\d+\.\d+\.\d+$/) });

/**
 * The signals orca-plugin.json decides on its own: `manifestFields` counts name, version, description, license and
 * `engines.orca`, each given with a value, and `nameValid` reads the id, which Orca installs the plugin by.
 */
export function orcaFileSignals(manifest: OrcaManifestFields) {
  return {
    manifestFields: [
      filled(manifest.name),
      versionLabel.safeParse(manifest.version).success,
      filled(manifest.description),
      typeof manifest.license === 'string' && isLicenseValue(manifest.license),
      orcaEngines.safeParse(manifest.engines).success,
    ].filter(Boolean).length,
    nameValid: validName(typeof manifest.id === 'string' ? manifest.id : undefined),
  };
}
