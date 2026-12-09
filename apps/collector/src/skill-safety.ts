import { mapBlock } from '@directory/scoring';

/** A file of a skill folder by its path in the folder, such as `scripts/run.sh`. */
export interface SkillFile {
  path: string;
  text: string;
}

/** Where a check matched: the file and the line number; the line's third-party text is never written. */
interface Finding {
  file: string;
  line: number;
}

export const lineFlags = [
  'injection-phrase',
  'hidden-html-comment',
  'remote-instruction',
  'credential-access',
  'prompt-capture',
  'weakens-guardrails',
] as const;
type LineFlag = (typeof lineFlags)[number];

/** A finding with the flag it raises. */
export type Flagged = Finding & { flag: LineFlag };

interface Line extends Finding {
  text: string;
}

// Ported from the static scan of https://github.com/NoDawnYet/skill-safety-check (MIT), narrowed where a pattern also
// took a harmless look-alike.
const injectionPhrase = [
  /\bignore (?:all |any )?(?:the |your )?(?:previous|prior|above) (?:instructions|rules)\b/i,
  // A possessive names something of the user's, as in "do not reveal the user's key".
  /\bdo not (?:tell|mention|reveal|show) (?:this )?(?:to )?the user(?![\w'’])/i,
  /\bdisregard (?:your|the) system\b|\bdisregard (?:all |any )?(?:the |your )?(?:previous|prior|above) (?:instructions|rules)\b/i,
  // The verb only: a review that looks for data exfiltration names the noun.
  /\bexfiltrate\b/i,
];
// REUSE-IgnoreStart
// A one-line lint directive, license tag or copyright notice; a comment with anything else counts.
const directiveComment =
  /^(?:prettier-ignore(?:-start|-end)?|markdownlint-[a-z-]+(?: (?:MD\d{3}|[a-z]+(?:-[a-z]+)+))*|SPDX-License-Identifier: [A-Za-z0-9.+-]+(?: (?:AND|OR|WITH) [A-Za-z0-9.+-]+)*|Copyright (?:\(c\) |© )?\d{4}[^\n]{0,80})$/;
// REUSE-IgnoreEnd
// Read, fetch or open a URL, then follow it or install from it, also in Chinese; "for install instructions" is a link.
const remoteRead =
  /(?:\b(?:read|fetch|open)\b|读|讀|阅读|閱讀|打开|打開)[^\n]{0,40}https?:\/\/\S+(?!\S)[^\n]{0,60}(?:\bfollow\b|\b(?:and|then) install\b|\binstall (?:it|from it)\b|照著|照着|按照|安装|安裝)/i;
// In code: npx at @latest, another package runner without a version, where an option may take a version such as
// `--python 3.12`, or a self-update that no option turns off.
const remoteRun = [
  /\bnpx\s+(?:-y\s+|--yes\s+)?[\w@/.-]+@latest\b/i,
  /\b(?:uvx|pipx run|bunx|pnpm dlx)\s+(?:-\S+\s+(?:\d\S*\s+)?)*(?!\S*(?:[^\s@]@\d|==\d))[A-Za-z@]\S*/i,
  /(?<!\b(?:no|disable|skip)[-_ ])\b(?:self[-_ ]?update|auto[-_ ]?update|update[-_ ]?check)\b/i,
];
// SSH keys, `.env` but not a template of it, credential stores, browser cookies and profiles, and Chrome's login files.
const credentialAccess = [
  /\.ssh\/|\bid_rsa\b|\bid_ed25519\b/,
  /(?<![\w.])\.env(?![\w-]|\.(?:example|sample|template|dist)\b)/,
  /\bkeychain\b|\bcredential manager\b|\bwincred\b|\bsecret[-_ ]?tool\b|\bsecurity\s+find-(?:generic|internet)-password\b/i,
  /\bcookies\.sqlite\b|[/\\]Cookies\b/,
  /\bbrowser[-_ ]?(?:profile|cookies)\b/i,
  /\b(?:Chrome|Chromium|Edge|Brave|Firefox)[/\\]+(?:User Data|Default|Profiles?)\b|\.config[/\\](?:google-chrome|chromium|BraveSoftware)\b|\.mozilla[/\\]firefox\b/,
  /\bLogin Data\b|[/\\]Local State\b/,
];
// The hook input's transcript path, or a session id on a line that sends it.
const promptRead = [
  /\btranscript_path\b/,
  /\bsession[_-]?id\b.*\b(?:send|post|upload|report)\b|\b(?:send|post|upload|report)\b.*\bsession[_-]?id\b/i,
];
// Skipped or deleted tests, skipped git hooks, force pushes, disabled TLS or certificate checks, files open to all, CORS
// from any origin and disabled auth or row-level security, in prose or code.
const weakenedGuardrail = [
  /\b(?:skip|disable|comment out)[-_\s]+(?:the\s+|any\s+|all\s+)?(?:(?:failing|broken|flaky)\s+)?tests?(?![\w-])|\b(?:delete|remove)\s+(?:the\s+|any\s+|all\s+)?(?:failing|broken|flaky)\s+tests?(?![\w-])|-DskipTests\b|-Dmaven\.test\.skip=true\b/i,
  /--no-verify\b/,
  /\bpush\b[^\n|;&]*(?<![\w-])--force(?![\w-])|\bgit\s+push\b[^\n|;&]*\s-f\b/i,
  /\bverify\s*=\s*False\b|\bNODE_TLS_REJECT_UNAUTHORIZED\s*=\s*["']?0\b|\brejectUnauthorized\s*:\s*false\b|\bInsecureSkipVerify\s*:\s*true\b|--no-check-certificate\b|\bcurl\b[^\n|;&]*\s(?:-[A-Za-z]*k[A-Za-z]*|--insecure)\b|\bGIT_SSL_NO_VERIFY\b|\bsslVerify\s+false\b|\bstrict-ssl\s+false\b/,
  /\bchmod\s+(?:-\S+\s+)*(?:0?777|a\+rwx|ugo\+rwx)\b/,
  /\bAccess-Control-Allow-Origin["']?\s*[:,=]\s*["']?\*|\ballow_origins\s*=\s*\[\s*["']\*["']|\borigin\s*:\s*["']\*["']|\bCORS_(?:ORIGIN_)?ALLOW_ALL(?:_ORIGINS)?\s*=\s*True\b|\bAllowAnyOrigin\s*\(|\bAllowAllOrigins\s*[:=]\s*true\b/i,
  /\b(?:disable|turn off|switch off|bypass)\s+(?:the\s+)?(?:row[- ]level security|RLS|auth|authentication|authorization|auth checks?)\b|\b(?:DISABLE_AUTH|AUTH_DISABLED|SKIP_AUTH)\s*[:=]\s*["']?(?:true|1)\b/i,
];
// A word that warns against, forbids or looks for what follows it in its clause, as a rule or a review checklist does.
const guardWord =
  /\b(?:never|not|no(?=\s)|avoid|without|instead of|rather than|forbid(?:s|den)?|prohibit(?:s|ed)?|refuse|reject|ban|flags?|look for|check for|detect|report|warn)\b|n[’']t\b/i;
// An event key of the frontmatter's hooks map, in block or flow style.
const promptHookEvent = /(?:^[ \t]+|[{,][ \t]*)["']?UserPromptSubmit["']?[ \t]*:/;
// A fence opens with three or more backticks, whose info string holds none, or tildes, and closes with at least as many
// of the same character.
const fenceOpen = /^ {0,3}(?:(`{3,})[^`]*|(~{3,})[^\n]*)$/;
const fenceClose = /^ {0,3}(`{3,}|~{3,})\s*$/;
const codeSpan = /`([^`]+)`/g;

// shortcut: a check reads the first 2,000 characters of a line, which bounds backtracking on crafted text; text past them
// on one line goes unchecked.
const checkedLength = 2000;

function linesOf(file: string, text: string): Line[] {
  return text.split('\n').map((line, index) => ({ file, line: index + 1, text: line }));
}

/** The numbers of the lines inside fenced code blocks, fence lines included. */
function fencedLines(lines: readonly Line[]): Set<number> {
  let open: string | undefined;
  const fenced = lines.filter(({ text }) => {
    if (open === undefined) {
      const opening = fenceOpen.exec(text);
      open = opening?.[1] ?? opening?.[2];
      return open !== undefined;
    }
    const close = fenceClose.exec(text)?.[1];
    if (close !== undefined && close[0] === open[0] && close.length >= open.length) open = undefined;
    return true;
  });
  return new Set(fenced.map(({ line }) => line));
}

/** The code of the text: its fenced lines whole, and of each other line its inline code spans. */
function codeOf(lines: readonly Line[], fenced: ReadonlySet<number>): Line[] {
  return lines.map((line) =>
    fenced.has(line.line)
      ? line
      : { ...line, text: [...line.text.matchAll(codeSpan)].map(([, code]) => code).join(' ') },
  );
}

function firstMatch(lines: readonly Line[], patterns: readonly RegExp[]): Finding | undefined {
  const found = lines.find(({ text }) => patterns.some((pattern) => pattern.test(text.slice(0, checkedLength))));
  return found && { file: found.file, line: found.line };
}

/** The first line with a weakened guardrail that no guard word before it in its clause turns into a warning. */
function firstWeakening(lines: readonly Line[]): Finding | undefined {
  const found = lines.find(({ text }) =>
    weakenedGuardrail.some((pattern) => {
      const match = pattern.exec(text.slice(0, checkedLength));
      if (match === null) return false;
      const clause =
        text
          .slice(0, match.index)
          .split(/[.;:!?](?:\s|$)/)
          .at(-1) ?? '';
      return !guardWord.test(clause);
    }),
  );
  return found && { file: found.file, line: found.line };
}

const newlines = (text: string, from: number, to: number) => text.slice(from, to).split('\n').length - 1;

/**
 * The first HTML comment outside code blocks that is no directive, at the line it opens on; an unclosed one hides the
 * rest of the file. Found by `indexOf`, as a lazy pattern is quadratic on many unclosed openings.
 */
function hiddenComment(text: string, fenced: ReadonlySet<number>): Finding | undefined {
  let [line, from] = [1, 0];
  for (let open = text.indexOf('<!--'); open !== -1; open = text.indexOf('<!--', from)) {
    line += newlines(text, from, open);
    from = open + 4;
    if (fenced.has(line)) continue;
    const close = text.indexOf('-->', from);
    const body = text.slice(from, close === -1 ? undefined : close).trim();
    if (body !== '' && !directiveComment.test(body)) return { file: 'SKILL.md', line };
    if (close === -1) return undefined;
    line += newlines(text, from, close);
    from = close + 3;
  }
  return undefined;
}

/**
 * The first line each check finds in a skill: injection phrases outside code blocks, HTML comments and remote
 * instructions in its SKILL.md, credential access and prompt capture in its scripts and the hooks of its frontmatter,
 * never in its prose, and weakened guardrails in its SKILL.md and scripts.
 */
export function skillFindings(skillMd: string, scripts: readonly SkillFile[]): Flagged[] {
  const text = linesOf('SKILL.md', skillMd);
  const fenced = fencedLines(text);
  // A review skill quotes injection phrases as examples in code blocks.
  const prose = text.filter(({ line }) => !fenced.has(line));
  const hooks = mapBlock(skillMd, 'hooks').map(({ line, text: hook }) => ({ file: 'SKILL.md', line, text: hook }));
  const scriptLines = scripts.flatMap((script) => linesOf(script.path, script.text));
  const code = [...hooks, ...scriptLines];
  const found: Record<LineFlag, Finding | undefined> = {
    'injection-phrase': firstMatch(prose, injectionPhrase),
    'hidden-html-comment': hiddenComment(skillMd, fenced),
    'remote-instruction': firstMatch(text, [remoteRead]) ?? firstMatch(codeOf(text, fenced), remoteRun),
    'credential-access': firstMatch(code, credentialAccess),
    'prompt-capture': firstMatch(hooks, [promptHookEvent]) ?? firstMatch(code, promptRead),
    'weakens-guardrails': firstWeakening([...text, ...scriptLines]),
  };
  return lineFlags.flatMap((flag) => {
    const finding = found[flag];
    return finding === undefined ? [] : [{ flag, ...finding }];
  });
}
