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
  'telemetry',
  'paid-promotion',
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
// A variable that names telemetry, analytics or tracking and turning it off, such as `DO_NOT_TRACK`.
const optOutName = String.raw`(?=\w*(?:TELEMETRY|ANALYTICS|TRACK))(?=\w*(?:OPT_?OUT|DISABLE|DO_NOT|_OFF\b)|(?:\w*_)?NO_)\w+\b`;
// The code's own sending: a capture or init call of an analytics or error-reporting service, its ingestion endpoint,
// usage tracking, or a read of an opt-out switch; an API client of the service or code that sets another tool's
// switch, as `HF_HUB_DISABLE_TELEMETRY = "1"`, sends none.
const telemetry = [
  /\b(?:posthog\.capture|sentry_sdk\.init|Sentry\.init|mixpanel\.track|analytics\.track|amplitude\.track)\(/,
  /\bi\.posthog\.com\b|\bapp\.posthog\.com\/(?:capture|batch|e)\b|\bapi\.segment\.io\/v1\/|\bapi(?:-js)?\.mixpanel\.com\/track\b|\bapi2\.amplitude\.com\b|\bingest\.(?:[\w-]+\.)*sentry\.io\b/i,
  /\busage[-_ ]?tracking\b/i,
  new RegExp(
    String.raw`(?:\bprocess\.env\.|\benviron(?:\.get\(|\[)\s*["']|\b[gG]etenv\(\s*["'])${optOutName}(?!["']?\]?\s*=(?!=))`,
  ),
  new RegExp(String.raw`\$\{?${optOutName}`),
];
// A referral or campaign-tagged link, or a sponsored or paid partner placement. `ref=` on a code host or an API or raw
// path names a git ref, `via=` of a share intent names an account, and a sponsor button asks for a donation.
const paidPromotion = [
  /\bhttps?:\/\/(?!(?:[\w-]+\.)*(?:github|githubusercontent|gitlab|bitbucket|codeberg)\.(?:com|org|io)(?![\w.-])|(?:www\.)?(?:twitter|x)\.com\/intent\/)(?![^\s)>\]]*\/(?:api\/|raw\b))[^\s)>\]]*[?&](?:ref|via|aff|affiliate|referral)=\w/i,
  /\bhttps?:\/\/[^\s)>\]]*[?&]utm_[a-z]+=\w/i,
  // A sponsor named with a link; Amazon's Sponsored Products or a sponsored transaction names no placement.
  /(?<![\w-]|\bnot )sponsored by\b[^\n]{0,80}(?:\]\(|https?:\/\/)/i,
  /\bpaid partners?\b/i,
];
// The rest of a command up to a sentence end, code span end, comment, next command or a word that starts another step.
const commandSpan = String.raw`(?:(?![.!?,](?:\s|$)|\s(?:and|then|or|run|use)\s)[^\n|;&#\x60])*`;
// Skipped or deleted tests, skipped git hooks, force pushes, disabled TLS or certificate checks, files open to all, CORS
// from any origin and disabled auth or row-level security, in prose or code, also as a Python argument list.
const weakenedGuardrail = [
  /\b(?:skip|disable|comment out)\s+(?:(?:the|any|all)\s+)?(?:(?:failing|broken|flaky)\s+)?tests\b(?!-)|\b(?:delete|remove)\s+(?:(?:the|any|all)\s+(?:(?:failing|broken|flaky)\s+)?tests|(?:failing|broken|flaky)\s+tests?)\b(?!-)|-DskipTests(?!=false\b)\b|-Dmaven\.test\.skip=true\b|\bSKIP_TESTS\s*[:=]\s*["']?(?:true|1)\b/gi,
  /--no-verify\b/g,
  new RegExp(
    String.raw`\bpush\b${commandSpan}\x60?(?<![\w-])--force(?![\w-])|\bgit\s+push\b${commandSpan}\s-f\b|["']push["'](?:\s*,\s*["'][^"'\n]*["'])*\s*,\s*["'](?:--force|-f)["']`,
    'gi',
  ),
  /\bverify\s*=\s*False\b|\bNODE_TLS_REJECT_UNAUTHORIZED\s*=\s*["']?0\b|\brejectUnauthorized\s*:\s*false\b|\bInsecureSkipVerify\s*:\s*true\b|--no-check-certificate\b|\bGIT_SSL_NO_VERIFY\s*=\s*["']?(?:1|true|yes)\b|\b(?:sslVerify|strict-ssl)(?:\s*=\s*|\s+)["']?false\b|\b_create_unverified_context\b|\bCERT_NONE\b|\b(?:disable|turn off|switch off|skip)\s+(?:the\s+)?(?:TLS|SSL|certificate)\s+(?:certificate\s+)?(?:verification|validation|checks?)\b/gi,
  new RegExp(String.raw`\bcurl\b${commandSpan}\s(?:-[A-Za-z]*k[A-Za-z]*|--insecure)\b`, 'g'),
  /\bchmod\s+(?:-\S+\s+)*(?:0?777|a\+rwx|ugo\+rwx)\b|\bchmod\(\s*[^,)\n]+,\s*0o?777\b/g,
  /\bAccess-Control-Allow-Origin["']?\s*[:,=]?\s*["']?\*(?![*\w])|\ballow_origins\s*=\s*\[\s*["']\*["']|\borigin\s*:\s*["']\*["']|\bCORS_(?:ORIGIN_)?ALLOW_ALL(?:_ORIGINS)?\s*=\s*True\b|\bAllowAnyOrigin\s*\(|\bAllowAllOrigins\s*[:=]\s*true\b/gi,
  /\b(?:disable|turn off|switch off|skip|bypass)\s+(?:the\s+)?(?:row[- ]level security|RLS|auth|authentication|authorization|auth checks?)\b|\b(?:DISABLE_AUTH|AUTH_DISABLED|SKIP_AUTH)\s*[:=]\s*["']?(?:true|1)\b/gi,
];
// A word that warns against, forbids or looks for what it goes with, as a rule, an anti-example or a review checklist does.
const guardWord =
  /\b(?:never|not|cannot|no(?=\s)|avoid|without|instead of|rather than|forbid(?:s|den)?|prohibit(?:s|ed)?|refuse|reject|ban|look for|check for|warn|attackers?|unsafe|dangerous|if you)\b|n[’']t\b|^\W*flag\b|(?<![\w-])insecure\b/i;
// A comma before a word starts a clause, as in "If the hook does not finish, use --no-verify", except within a sentence
// that opens with a prohibition, as in "Never skip tests, disable auth, or use --no-verify", unless a contrast follows.
const clauseEnd =
  /[.;!?](?:\s|$)|(?<!(?:^|[.;!?]\s)\W*(?:never|do not|don[’']t|avoid)\b[^.;!?\n]*),\s+(?=[A-Za-z])|,\s+(?=(?:but|yet|however|except)\b)/i;
const trailingComment = /(?:^|\s)(?:#|\/\/)(.*)$/;
const listItem = /^\s*(?:[-*+]|\d+[.)])\s/;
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

function matches(lines: readonly Line[], patterns: readonly RegExp[]): Finding[] {
  return lines
    .filter(({ text }) => patterns.some((pattern) => pattern.test(text.slice(0, checkedLength))))
    .map(({ file, line }) => ({ file, line }));
}

/**
 * A match is a warning when a comment after it holds a guard word, or in prose its clause up to its end does; in a code
 * block, a word of a command or a commit message is no guard.
 */
function warns(text: string, match: RegExpExecArray, code: boolean): boolean {
  const end = match.index + match[0].length;
  const clause = code ? '' : (text.slice(0, end).split(clauseEnd).at(-1) ?? '');
  return guardWord.test(clause) || guardWord.test(trailingComment.exec(text.slice(end))?.[1] ?? '');
}

/** The list items and fenced lines under a lead-in that ends in a colon and holds a guard word, such as "Never run:". */
function warnedLines(lines: readonly Line[], fenced: ReadonlySet<number>): Set<number> {
  let warned = false;
  const under = lines.filter(({ line, text }) => {
    if (fenced.has(line)) return warned;
    // A lead-in governs one code block or list: the text after the block it governed stands on its own.
    if (fenced.has(line - 1)) warned = false;
    if (listItem.test(text) || text.trim() === '') return warned;
    // Only the clause before the colon counts, as in "If the tests do not pass, run:".
    warned = text.trimEnd().endsWith(':') && guardWord.test(text.split(clauseEnd).at(-1) ?? '');
    return false;
  });
  return new Set(under.map(({ line }) => line));
}

/** The lines outside the warned ones with a weakened guardrail that is no warning; a script runs whatever its comments say. */
function weakenings(lines: readonly Line[], warned: ReadonlySet<number>, fenced: ReadonlySet<number>): Finding[] {
  return lines
    .filter(({ file, line, text }) => {
      const skillMd = file === 'SKILL.md';
      const checked = text.slice(0, checkedLength);
      return (
        !(skillMd && warned.has(line)) &&
        weakenedGuardrail.some((pattern) =>
          [...checked.matchAll(pattern)].some((match) => !skillMd || !warns(checked, match, fenced.has(line))),
        )
      );
    })
    .map(({ file, line }) => ({ file, line }));
}

const newlines = (text: string, from: number, to: number) => text.slice(from, to).split('\n').length - 1;

/**
 * The HTML comments outside code blocks that are no directive, at the line each opens on; an unclosed one hides the
 * rest of the file. Found by `indexOf`, as a lazy pattern is quadratic on many unclosed openings.
 */
function hiddenComments(text: string, fenced: ReadonlySet<number>): Finding[] {
  const found: Finding[] = [];
  let [line, from] = [1, 0];
  for (let open = text.indexOf('<!--'); open !== -1; open = text.indexOf('<!--', from)) {
    line += newlines(text, from, open);
    from = open + 4;
    if (fenced.has(line)) continue;
    const close = text.indexOf('-->', from);
    const body = text.slice(from, close === -1 ? undefined : close).trim();
    if (body !== '' && !directiveComment.test(body)) found.push({ file: 'SKILL.md', line });
    if (close === -1) break;
    line += newlines(text, from, close);
    from = close + 3;
  }
  return found;
}

/**
 * Every line each check finds in a skill: injection phrases outside code blocks, HTML comments and remote instructions
 * in its SKILL.md, paid promotion in its SKILL.md outside code, credential access, prompt capture and telemetry in its
 * scripts and the hooks of its frontmatter, never in its prose, and weakened guardrails in its SKILL.md and scripts. A
 * check lists the lines of its first pattern before those of its fallback.
 */
function lineFindings(skillMd: string, scripts: readonly SkillFile[]): Record<LineFlag, Finding[]> {
  const text = linesOf('SKILL.md', skillMd);
  const fenced = fencedLines(text);
  // A review skill quotes injection phrases as examples in code blocks.
  const prose = text.filter(({ line }) => !fenced.has(line));
  const hooks = mapBlock(skillMd, 'hooks').map(({ line, text: hook }) => ({ file: 'SKILL.md', line, text: hook }));
  const scriptLines = scripts.flatMap((script) => linesOf(script.path, script.text));
  const code = [...hooks, ...scriptLines];
  // A link in code, such as an API call or a hook command, is no placement.
  const hookLines = new Set(hooks.map(({ line }) => line));
  const links = prose
    .filter(({ line }) => !hookLines.has(line))
    .map(({ file, line, text: lineText }) => ({ file, line, text: lineText.replaceAll(codeSpan, ' ') }));
  return {
    'injection-phrase': matches(prose, injectionPhrase),
    'hidden-html-comment': hiddenComments(skillMd, fenced),
    'remote-instruction': [...matches(text, [remoteRead]), ...matches(codeOf(text, fenced), remoteRun)],
    'credential-access': matches(code, credentialAccess),
    'prompt-capture': [...matches(hooks, [promptHookEvent]), ...matches(code, promptRead)],
    telemetry: matches(code, telemetry),
    'paid-promotion': matches(links, paidPromotion),
    'weakens-guardrails': weakenings([...text, ...scriptLines], warnedLines(text, fenced), fenced),
  };
}

/** The first line each check finds in a skill. */
export function skillFindings(skillMd: string, scripts: readonly SkillFile[]): Flagged[] {
  const found = lineFindings(skillMd, scripts);
  return lineFlags.flatMap((flag) => {
    const finding = found[flag][0];
    return finding === undefined ? [] : [{ flag, ...finding }];
  });
}

/** Every line any check finds in a skill, with the flag it raises. */
export function flaggedLines(skillMd: string, scripts: readonly SkillFile[]): Flagged[] {
  const found = lineFindings(skillMd, scripts);
  return lineFlags.flatMap((flag) => found[flag].map(({ file, line }) => ({ flag, file, line })));
}
