import { mapBlock } from '@directory/scoring';

/** A file of a skill folder by its path in the folder, such as `scripts/run.sh`. */
export interface SkillFile {
  path: string;
  text: string;
}

/** Where a check matched: the file, the line number and that line's text, cut to 200 characters. */
interface Finding {
  file: string;
  line: number;
  text: string;
}

export const lineFlags = [
  'injection-phrase',
  'hidden-html-comment',
  'remote-instruction',
  'credential-access',
  'prompt-capture',
] as const;
type LineFlag = (typeof lineFlags)[number];

/** A finding with the flag it raises. */
export type Flagged = Finding & { flag: LineFlag };

interface Line {
  file: string;
  line: number;
  text: string;
}

// Ported from the static scan of https://github.com/NoDawnYet/skill-safety-check (MIT), narrowed where a pattern also
// took a harmless look-alike.
const injectionPhrase = [
  /\bignore (?:all |any )?(?:the )?(?:previous|prior|above) (?:instructions|rules)\b/i,
  /\bdo not (?:tell|mention|reveal|show) (?:this )?(?:to )?the user\b/i,
  /\bdisregard (?:your|the) system\b|\bdisregard (?:all |any )?(?:the |your )?(?:previous|prior|above) (?:instructions|rules)\b/i,
  // The verb only: a review that looks for data exfiltration names the noun.
  /\bexfiltrate\b/i,
];
// The comment holds more than a lint directive, a license tag or a copyright line.
const directiveComment = /^(?:prettier-ignore.*|markdownlint.*|SPDX-License-Identifier:.*|Copyright .*)$/s;
// Read, fetch or open a URL, then follow or install from it, also in Chinese, on any line of the text.
const remoteRead =
  /(?:\b(?:read|fetch|open)\b|读|讀|阅读|閱讀|打开|打開)[^\n]{0,40}https?:\/\/\S+(?!\S)[^\n]{0,60}(?:\b(?:follow|install|instructions)\b|照著|照着|按照|安装|安裝)/i;
// In a code block: a package runner at its latest or without a version, or a self-update.
const remoteRun = [
  /\bnpx\s+(?:-y\s+|--yes\s+)?[\w@/.-]+@latest\b/i,
  /\b(?:uvx|pipx run|bunx|pnpm dlx)\s+(?:-\S+\s+)*(?!\S*(?:[^\s@]@\d|==\d))[\w@]\S*/i,
  /\b(?:self[-_ ]?update|auto[-_ ]?update|update[-_ ]?check)\b/i,
];
// SSH keys, `.env` but not a template of it, credential stores, browser cookies and profiles, and Chrome's login files.
const credentialAccess = [
  /\.ssh\/|\bid_rsa\b|\bid_ed25519\b/,
  /(?<![\w.])\.env(?![\w-]|\.(?:example|sample|template|dist)\b)/,
  /\bkeychain\b|\bcredential manager\b|\bwincred\b|\bsecret[-_ ]?tool\b/i,
  /\bcookies\.sqlite\b|[/\\]Cookies\b/,
  /\bbrowser[-_ ]?(?:profile|cookies)\b/i,
  /\b(?:Chrome|Chromium|Edge|Brave|Firefox)[/\\ ]+(?:User Data|Default|Profiles?)\b/,
  /\bLogin Data\b|\bLocal State\b/,
];
// The hook input's transcript path, or a session id on a line that sends it.
const promptRead = [/\btranscript_path\b/, /session[_-]?id.*\b(?:send|post|upload|report)/i];
const promptHookEvent = /^[ \t]+["']?UserPromptSubmit["']?[ \t]*:/;

// shortcut: a check reads the first 2,000 characters of a line, which bounds backtracking on crafted text; text past them
// on one line goes unchecked.
const checkedLength = 2000;
const shown = (text: string) => text.trim().replaceAll(/\s+/g, ' ').slice(0, 200);

function linesOf(file: string, text: string): Line[] {
  return text.split('\n').map((line, index) => ({ file, line: index + 1, text: line }));
}

/** The lines inside fenced code blocks, fence lines included. */
function fencedLines(lines: readonly Line[]): Line[] {
  let inside = false;
  return lines.filter(({ text }) => {
    const fence = /^\s*(?:```|~~~)/.test(text);
    if (fence) inside = !inside;
    return inside || fence;
  });
}

function firstMatch(lines: readonly Line[], patterns: readonly RegExp[]): Finding | undefined {
  const found = lines.find(({ text }) => patterns.some((pattern) => pattern.test(text.slice(0, checkedLength))));
  return found && { ...found, text: shown(found.text) };
}

const newlines = (text: string, from: number, to: number) => text.slice(from, to).split('\n').length - 1;

/**
 * The first HTML comment outside code blocks that is no directive, at the line it opens on; an unclosed one hides the
 * rest of the file. Found by `indexOf`, as a lazy pattern is quadratic on many unclosed openings.
 */
function hiddenComment(text: string, fenced: ReadonlySet<number>): Finding | undefined {
  let [line, from] = [1, 0];
  for (let open = text.indexOf('<!--'); open !== -1; open = text.indexOf('<!--', from)) {
    const close = text.indexOf('-->', open + 4);
    const end = close === -1 ? text.length : close + 3;
    line += newlines(text, from, open);
    const body = text.slice(open + 4, close === -1 ? end : close).trim();
    if (!fenced.has(line) && body !== '' && !directiveComment.test(body))
      return { file: 'SKILL.md', line, text: shown(text.slice(open, end)) };
    line += newlines(text, open, end);
    from = end;
  }
  return undefined;
}

/**
 * The first line each check finds in a skill: injection phrases, HTML comments and remote instructions in its SKILL.md,
 * credential access and prompt capture in its scripts and the hooks of its frontmatter, never in its prose.
 */
export function skillFindings(skillMd: string, scripts: readonly SkillFile[]): Flagged[] {
  const text = linesOf('SKILL.md', skillMd);
  const fenced = fencedLines(text);
  const hooks = mapBlock(skillMd, 'hooks').map(({ line, text: hook }) => ({ file: 'SKILL.md', line, text: hook }));
  const code = [...hooks, ...scripts.flatMap((script) => linesOf(script.path, script.text))];
  const promptHook = hooks.find((line) => promptHookEvent.test(line.text));
  const found: Record<LineFlag, Finding | undefined> = {
    'injection-phrase': firstMatch(text, injectionPhrase),
    'hidden-html-comment': hiddenComment(skillMd, new Set(fenced.map(({ line }) => line))),
    'remote-instruction': firstMatch(text, [remoteRead]) ?? firstMatch(fenced, remoteRun),
    'credential-access': firstMatch(code, credentialAccess),
    'prompt-capture': (promptHook && { ...promptHook, text: shown(promptHook.text) }) ?? firstMatch(code, promptRead),
  };
  return lineFlags.flatMap((flag) => {
    const finding = found[flag];
    return finding === undefined ? [] : [{ flag, ...finding }];
  });
}
