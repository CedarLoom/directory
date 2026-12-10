import { fencedLines } from './fenced-lines.ts';
import { readFrontmatter } from './frontmatter.ts';

/** An entry of a skill folder: a file or folder at its root, or one level below as `<folder>/<name>`. */
export interface FolderEntry {
  path: string;
  type: string;
}

// After the dead reference checks of plugins/cedarloom/skills/audit/token-budget.mts in CedarLoom/cedarloom: a link names
// a file for sure, a path in code only when its first folder ships with the skill, as it may name a file of the project.
const inlineLink = /\]\(\s*<?([^\s<>()]+)>?(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g;
const codeSpan = /`+([^`]+)`+/g;
const codePath = /(?<![\w@./${}-])(?:\.\/)?[\w@-][\w@.-]*(?:\/[\w@.-]+)+\/?/g;
const skillDirPath = /\$\{CLAUDE_SKILL_DIR\}\/([\w@./-]+)/g;
const external = /^(?:[a-z][a-z0-9+.-]*:|\/|#|\$)/i;

/** The segments of a path within the skill folder; none for one that leaves it or names no file. */
function segments(target: string): string[] {
  const path = target.split(/[#?]/)[0] ?? '';
  let decoded: string;
  try {
    decoded = decodeURIComponent(path);
  } catch (error) {
    // A malformed escape names no file.
    if (error instanceof URIError) return [];
    throw error;
  }
  const parts = decoded
    .replace(/[.,;:]+$/, '')
    .split('/')
    .filter((part) => part !== '' && part !== '.');
  return parts.includes('..') ? [] : parts;
}

/**
 * Whether the listing shows that the path is missing: its first segment, or its second below a listed folder, is not
 * there. A path through a listed file, such as a symbolic link, or below the second level is taken as there.
 */
function missing(parts: readonly string[], listing: ReadonlyMap<string, string>): boolean {
  for (const depth of [1, 2]) {
    if (parts.length < depth) return false;
    const type = listing.get(parts.slice(0, depth).join('/'));
    if (type === undefined) return true;
    if (parts.length > depth && type !== 'tree') return false;
  }
  return false;
}

/** The link targets of the prose lines and the code of the text: its code spans and fenced code lines. */
function namedPaths(body: string): { linked: string[]; inCode: string[] } {
  const lines = body.split(/\r?\n/).map((text, index) => ({ line: index + 1, text }));
  const fenced = fencedLines(lines);
  const prose = lines.filter(({ line }) => !fenced.has(line)).map(({ text }) => text);
  const code = [
    ...lines.filter(({ line }) => fenced.has(line)).map(({ text }) => text),
    ...prose.flatMap((text) => [...text.matchAll(codeSpan)].map((match) => match[1] ?? '')),
  ];
  const linked = prose.flatMap((text) =>
    [...text.replaceAll(codeSpan, '').matchAll(inlineLink)].map((match) => match[1] ?? ''),
  );
  return {
    linked: [
      ...linked.filter((target) => !external.test(target)),
      ...[...body.matchAll(skillDirPath)].map((match) => match[1] ?? ''),
    ],
    inCode: code.flatMap((text) => text.match(codePath) ?? []),
  };
}

/**
 * The paths a SKILL.md names that its folder does not ship, by the folder's listing: relative link targets and
 * `${CLAUDE_SKILL_DIR}` paths, and paths in code whose first folder the skill ships.
 */
export function missingFiles(text: string, entries: readonly FolderEntry[]): string[] {
  const listing = new Map(entries.map(({ path, type }) => [path, type]));
  const { linked, inCode } = namedPaths(readFrontmatter(text).body);
  const shipsFolder = (parts: readonly string[]) => parts.length > 1 && listing.get(parts[0] ?? '') === 'tree';
  const found = [...linked.map(segments), ...inCode.map(segments).filter(shipsFolder)];
  return [...new Set(found.filter((parts) => missing(parts, listing)).map((parts) => parts.join('/')))];
}
