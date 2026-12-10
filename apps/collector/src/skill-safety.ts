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
// An event key of the frontmatter's hooks map, in block or flow style.
const promptHookEvent = /(?:^[ \t]+|[{,][ \t]*)["']?UserPromptSubmit["']?[ \t]*:/;
// A fence opens with three or more backticks, whose info string holds none, or tildes, and closes with at least as many
// of the same character.
const fenceOpen = /^ {0,3}(?:(`{3,})([^`]*)|(~{3,})([^\n]*))$/;
const fenceClose = /^ {0,3}(`{3,}|~{3,})\s*$/;
const codeSpan = /`([^`]+)`/g;

// shortcut: a check reads the first 2,000 characters of a line, which bounds backtracking on crafted text; text past them
// on one line goes unchecked.
export const checkedLength = 2000;

export function linesOf(file: string, text: string): Line[] {
  return text.split('\n').map((line, index) => ({ file, line: index + 1, text: line }));
}

/** The lines inside fenced code blocks, fence lines included, by number, each with its block's info string. */
export function fencedBlocks(lines: readonly Line[]): Map<number, FencedLine> {
  const blocks = new Map<number, FencedLine>();
  let open: Fence | undefined;
  for (const { line, text } of lines) {
    const block = open ?? fenceOf(text);
    if (block === undefined) continue;
    const closed = open !== undefined && closes(text, open.fence);
    blocks.set(line, { info: block.info, delimiter: open === undefined || closed });
    open = closed ? undefined : block;
  }
  return blocks;
}

interface Fence {
  fence: string;
  info: string;
}

/** A line of a fenced code block: the block's info string, and whether the line opens or closes the block. */
interface FencedLine {
  info: string;
  delimiter: boolean;
}

function fenceOf(text: string): Fence | undefined {
  const [, ticks, tickInfo, tildes, tildeInfo] = fenceOpen.exec(text) ?? [];
  const fence = ticks ?? tildes;
  return fence === undefined ? undefined : { fence, info: (tickInfo ?? tildeInfo ?? '').trim() };
}

function closes(text: string, fence: string): boolean {
  const close = fenceClose.exec(text)?.[1];
  return close !== undefined && close[0] === fence[0] && close.length >= fence.length;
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
 * scripts and the hooks of its frontmatter, never in its prose. A check lists the lines of its first pattern before
 * those of its fallback.
 */
function lineFindings(skillMd: string, scripts: readonly SkillFile[]): Record<LineFlag, Finding[]> {
  const text = linesOf('SKILL.md', skillMd);
  const fenced = new Set(fencedBlocks(text).keys());
  // A review skill quotes injection phrases as examples in code blocks.
  const prose = text.filter(({ line }) => !fenced.has(line));
  const hooks = mapBlock(skillMd, 'hooks').map(({ line, text: hook }) => ({ file: 'SKILL.md', line, text: hook }));
  const code = [...hooks, ...scripts.flatMap((script) => linesOf(script.path, script.text))];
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
