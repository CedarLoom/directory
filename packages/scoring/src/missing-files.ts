import { codeSpans, withoutCodeSpans } from './code-span.ts';
import { fencedLines } from './fenced-lines.ts';
import { readFrontmatter } from './frontmatter.ts';

/** An entry of a skill folder: a file or folder at its root, or one level below as `<folder>/<name>`. */
export interface FolderEntry {
  path: string;
  type: string;
}

// After `deadRefs` of plugins/cedarloom/skills/audit/token-budget.mts in CedarLoom/cedarloom.
const inlineLink = /(?<![\\\w])\[(?:[^[\]\\\n]|\\.)*\]\(\s*<?([^\s<>()]+)>?(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g;
// A link reference definition, such as `[guide]: references/guide.md`; a footnote, `[^1]: ...`, is none.
const linkDefinition =
  /^ {0,3}\[(?!\^)(?:[^[\]\\\n]|\\.)+\]:[ \t]*<?([^\s<>]+)>?(?:[ \t]+(?:"[^"\n]*"|'[^'\n]*'|\([^()\n]*\)))?[ \t]*$/gm;
// A path ends at a character that is neither part of a path nor of a glob or placeholder, so `run-*.py` names none.
const pathEnd = String.raw`(?![\w@./*?{}<>$\[\]-])`;
// In code, only a path into the resource folders of the Agent Skills format: other paths may name files of the project.
const codePath = new RegExp(
  String.raw`(?<![\w@./$}~-])(?:\./)?(?:scripts|references|assets)(?:/[\w@.-]+)+${pathEnd}`,
  'g',
);
const skillDirPath = new RegExp(String.raw`\$\{?CLAUDE_SKILL_DIR\}?/([\w@.-]+(?:/[\w@.-]+)*)${pathEnd}`, 'g');
const external = /^(?:[a-z][a-z0-9+.-]*:|\/|#|\$|~)/i;
const pattern = /[*?{}<>$[\]]/;

/** The segments of a path within the skill folder; none for one that leaves it, holds a pattern or names no file. */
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
  if (external.test(decoded)) return [];
  // Trailing punctuation ends a sentence; a scan from the end, as `/[.,;:]+$/` is quadratic on a run of it.
  let end = decoded.length;
  while (end > 0 && '.,;:'.includes(decoded[end - 1] ?? '')) end--;
  const parts = decoded
    .slice(0, end)
    .split('/')
    .filter((part) => part !== '' && part !== '.');
  return parts.includes('..') || pattern.test(decoded) ? [] : parts;
}

/**
 * Whether the listing shows that the path is missing: its first segment, or its second below a listed folder, is not
 * there. A path through a listed file, such as a symbolic link, or below a listed subfolder is taken as there.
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

/** The matches of a path pattern, without one that a quote opens but does not close, such as part of a name with a blank. */
function quotedWhole(text: string, path: RegExp): RegExpExecArray[] {
  return [...text.matchAll(path)].filter((match) => {
    const quote = text[match.index - 1];
    return (quote !== '"' && quote !== "'") || text[match.index + match[0].length] === quote;
  });
}

/** The file link targets of the prose, the `CLAUDE_SKILL_DIR` paths, and the paths in code spans and fenced code. */
function namedPaths(body: string): { linked: string[]; inCode: string[] } {
  const lines = body.split(/\r?\n/).map((text, index) => ({ line: index + 1, text }));
  const fenced = fencedLines(lines);
  // A code span may hold a line break but no blank line, so prose is read by paragraph; a fenced line ends one too.
  const prose = lines
    .map(({ line, text }) => (fenced.has(line) || text.trim() === '' ? '' : text))
    .join('\n')
    .split('\n\n');
  const code = [...lines.filter(({ line }) => fenced.has(line)).map(({ text }) => text), ...prose.flatMap(codeSpans)];
  // A target without a dot or a slash, such as `URL` in a template, names no file.
  const linked = prose
    .map(withoutCodeSpans)
    .flatMap((text) => [...text.matchAll(inlineLink), ...text.matchAll(linkDefinition)].map((match) => match[1] ?? ''))
    .filter((target) => /[./]/.test(target));
  return {
    linked: [...linked, ...quotedWhole(body, skillDirPath).map((match) => match[1] ?? '')],
    inCode: code.flatMap((text) => quotedWhole(text, codePath).map((match) => match[0])),
  };
}

/** The paths a SKILL.md names within its folder, each as its segments, and the folder's listing. */
function namedInFolder(text: string, entries: readonly FolderEntry[]) {
  const listing = new Map(entries.map(({ path, type }) => [path, type]));
  const { linked, inCode } = namedPaths(readFrontmatter(text).body);
  const shipsFolder = (parts: readonly string[]) => listing.get(parts[0] ?? '') === 'tree';
  return { listing, found: [...linked.map(segments), ...inCode.map(segments).filter(shipsFolder)] };
}

const unique = (found: readonly (readonly string[])[]): string[] => [...new Set(found.map((parts) => parts.join('/')))];

/**
 * The paths a SKILL.md names that its folder does not ship, by the folder's listing: relative link targets and
 * `CLAUDE_SKILL_DIR` paths, and paths in code into a scripts, references or assets folder the skill ships.
 */
export function missingFiles(text: string, entries: readonly FolderEntry[]): string[] {
  const { listing, found } = namedInFolder(text, entries);
  return unique(found.filter((parts) => missing(parts, listing)));
}

/** The paths a SKILL.md names, as `missingFiles` reads them, that its folder's listing holds as files. */
export function shippedFiles(text: string, entries: readonly FolderEntry[]): string[] {
  const { listing, found } = namedInFolder(text, entries);
  return unique(found.filter((parts) => listing.get(parts.join('/')) === 'blob'));
}
