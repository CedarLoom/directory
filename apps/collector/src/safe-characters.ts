// Exact ASCII equals in the summary contract: quotation marks, Unicode hyphens, en dash, minus and spaces.
const safeCharacters: Record<string, string> = {
  '\u00A0': ' ',
  '\u2009': ' ',
  '\u202F': ' ',
  '\u2010': '-',
  '\u2011': '-',
  '\u2013': '-',
  '\u2212': '-',
  '\u2018': "'",
  '\u2019': "'",
  '"': "'",
  '\u201C': "'",
  '\u201D': "'",
};
const safeCharacterPattern = /[\u00A0\u2009\u202F\u2010\u2011\u2013\u2212\u2018\u2019"\u201C\u201D]/g;
// An em dash sets a clause apart like a spaced hyphen; spaced, it never joins the words beside it into one.
const emDash = /\s*\u2014\s*/g;
const trailingEllipsis = /(?<=[A-Za-z0-9)])\s*(?:\.{3}|\u2026)$/;
const interiorEllipsis = /(?<=[A-Za-z0-9)])\s*\u2026\s*(?=[A-Za-z0-9'(])/g;
const inlineBackticks = /`([^`\r\n]+)`/g;

// Prose operators with an exact plain-text wording; URL schemes, ports, paths, HTML entities and Markdown stay untouched.
const cAndCpp = /\bC\/C\+\+(?=\s|$|[.,;)-])/g;
const cpp = /\bC\+\+(?=\s|$|[.,;)/-])/g;
const plusNumber = /\b([A-Za-z0-9]+)\+([0-9]+)\b/g;
const trailingPlus = /\b(\d+)\+(?=\s|$|[.,;)])/g;
const spacedPlus = /(?<=[A-Za-z0-9)])\s+\+\s+(?=[A-Za-z0-9'(])/g;
const spacedAmpersand = /(?<=[A-Za-z0-9)])\s+&\s+(?=[A-Za-z0-9'(])/g;
const acronymAmpersand = /(?<=\b[A-Z]{1,3})&(?=[A-Z]{1,3}\b)/g;
const percentNumber = /\b(\d+)%(?=\s|$|[.,;)])/g;
// Single underscore inside an ASCII identifier; leading or trailing underscores (Markdown italics) stay untouched.
const identifierUnderscore = /(?<=[A-Za-z0-9])_(?=[A-Za-z0-9])/g;
// Prose colon followed by whitespace; URL schemes and host:port (colon before slash or digit) stay untouched.
const proseColon = /(?<=[A-Za-z0-9)])(?<!\b(?:https?|ftp|mailto|javascript|data|file|wss?)):(?=\s+[A-Za-z0-9'(])/gi;
// Allows a sentence-ending full stop after a repaired token, while refusing paths and multi-label host continuations.
const notPathOrHost = '(?!/|\\.(?!$| [A-Z]))';
// Recognized prose slash pairs; arbitrary two-segment paths such as etc/passwd or config/private stay untouched.
const andOr = new RegExp(`(?<![./:\\d])(?<![.!?]\\s+)\\band\\/or\\b${notPathOrHost}`, 'gi');
const acronymSlash = new RegExp(
  `(?<![./:\\d])(?<![.!?]\\s+)\\b(UI|UX|CI|CD|QA|QC)\\/(UI|UX|CI|CD|QA|QC)\\b${notPathOrHost}`,
  'g',
);
const abSlash = new RegExp(`(?<![./:\\d])(?<![.!?]\\s+)\\bA\\/B\\b${notPathOrHost}`, 'g');
const ioSlash = new RegExp(`(?<![./:\\d])(?<![.!?]\\s+)\\bI\\/O\\b${notPathOrHost}`, 'g');
const proseSlashPairs = [
  'read/write',
  'input/output',
  'yes/no',
  'true/false',
  'on/off',
  'light/dark',
  'client/server',
  'frontend/backend',
  'sync/async',
  'local/remote',
  'dev/prod',
  'macOS/Linux',
  'iOS/Android',
  'HTML/CSS',
  'JSON/YAML',
  'SVG/PNG',
  'HTTP/HTTPS',
  'REST/GraphQL',
  'import/export',
  'lint/format',
  'search/replace',
  'key/value',
  'pass/fail',
  'allow/deny',
  'include/exclude',
  'enable/disable',
  'show/hide',
  'add/remove',
  'create/edit',
  'start/stop',
  'before/after',
  'min/max',
]
  .map((pair) => pair.replace('/', '\\/'))
  .join('|');
const knownProseSlash = new RegExp(`(?<![./:\\d])(?<![.!?]\\s+)\\b(${proseSlashPairs})\\b${notPathOrHost}`, 'gi');

// Latin abbreviations and guaranteed non-TLD file or library suffixes (never any IANA TLD such as .app, .dev, .io or .me).
const nonTldExtensions =
  'js|ts|tsx|jsx|mjs|cjs|json|yaml|yml|toml|html|css|scss|svg|png|jpg|jpeg|gif|webp|pdf|pptx|docx|xlsx|csv|txt|glb|gltf|blend|wgsl|glsl|wasm|mod|lock|apk';
const egAbbreviation = /\be\.g\.(?=[,\s)])/gi;
const ieAbbreviation = /\bi\.e\.(?=[,\s)])/gi;
const vsAbbreviation = /\bvs\.(?=\s)/gi;
const etcAbbreviation = /\betc\.(?=\s+[a-z]|[),;])/gi;
const repoDocFile = new RegExp(`(?<![./:])\\b(SKILL|CLAUDE|README|AGENTS)\\.md\\b${notPathOrHost}`, 'g');
const nonTldWordSuffix = new RegExp(
  `(?<![./:])\\b([A-Za-z][A-Za-z0-9-]*)\\.(${nonTldExtensions})\\b${notPathOrHost}`,
  'gi',
);
const nonTldLeadingDot = new RegExp(`(?<=\\s|\\()\\.(${nonTldExtensions})\\b${notPathOrHost}`, 'gi');

function replaceProseSymbols(text: string): string {
  return text
    .replaceAll(cAndCpp, 'C and C plus plus')
    .replaceAll(cpp, 'C plus plus')
    .replaceAll(plusNumber, '$1 plus $2')
    .replaceAll(trailingPlus, '$1 plus')
    .replaceAll(spacedPlus, ' and ')
    .replaceAll(spacedAmpersand, ' and ')
    .replaceAll(acronymAmpersand, ' and ')
    .replaceAll(percentNumber, '$1 percent')
    .replaceAll(identifierUnderscore, '-')
    .replaceAll(proseColon, ';')
    .replaceAll(andOr, 'or')
    .replaceAll(acronymSlash, '$1 and $2')
    .replaceAll(abSlash, 'A-B')
    .replaceAll(ioSlash, 'I-O')
    .replaceAll(knownProseSlash, (match) => match.replace('/', ' or '));
}

function replaceSafeDots(text: string): string {
  return text
    .replaceAll(egAbbreviation, (match) => (match[0] === 'E' ? 'For example' : 'for example'))
    .replaceAll(ieAbbreviation, (match) => (match[0] === 'I' ? 'That is' : 'that is'))
    .replaceAll(vsAbbreviation, 'versus')
    .replaceAll(etcAbbreviation, 'etc')
    .replaceAll(repoDocFile, '$1')
    .replaceAll(nonTldWordSuffix, '$1 $2')
    .replaceAll(nonTldLeadingDot, '$1');
}

/** Replaces safe typography, prose operators and non-domain dots before the summary contract check. */
export function withSafeCharacters(text: string): string {
  const normalized = text
    .replaceAll(emDash, ' - ')
    .replaceAll(safeCharacterPattern, (character) => safeCharacters[character] ?? character)
    .replace(trailingEllipsis, '.')
    .replaceAll(interiorEllipsis, ', ')
    .replaceAll(inlineBackticks, '$1');
  return replaceSafeDots(replaceProseSymbols(normalized)).replaceAll(/ {2,}/g, ' ').trim();
}
