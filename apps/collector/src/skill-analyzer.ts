import {
  bodyLines,
  duplicatesInstructions,
  type FolderEntry,
  type Frontmatter,
  frontmatterFields,
  mapValue,
  missingFiles,
  nameFields,
  readFrontmatter,
  textField,
  tokenEstimate,
  unknownFields,
  unknownTools,
} from '@directory/scoring';
import { toolClasses, unrestrictedBash } from './tool-classes.ts';

/** The tool classes a skill's `allowed-tools` field names. */
export const skillToolClasses = (frontmatter: Frontmatter) => toolClasses(frontmatter.fields.get('allowed-tools'));

/**
 * The agents that take the skill: Codex asks for a name and a description
 * (https://developers.openai.com/plugins/build/skills); Antigravity and OpenCode offer a skill to the model by its
 * description (https://antigravity.google/docs/build-plugins/, https://opencode.ai/docs/skills).
 */
function skillAgents(frontmatter: Frontmatter) {
  const described = textField(frontmatter, 'description') !== undefined;
  return [
    'claude-code' as const,
    ...(described && textField(frontmatter, 'name') !== undefined ? ['codex' as const] : []),
    ...(described ? ['antigravity' as const, 'opencode' as const] : []),
  ];
}

// The YAML true or the strings "true" and "1", as the skills CLI reads `metadata.internal`: https://github.com/vercel-labs/skills/blob/main/docs/creating-skills.md
const internalValue = /^(?:true|True|TRUE|"true"|'true'|"1"|'1')(?:[ \t]+#.*)?$/s;

/** A SKILL.md whose `metadata.internal` hides the skill from the skills CLI's discovery. */
export const internalSkill = (text: string): boolean =>
  internalValue.test(mapValue(text, 'metadata', 'internal') ?? '');

// Ported from the static scan of https://github.com/NoDawnYet/skill-safety-check (MIT). Joiners and direction marks stay out: emoji and right-to-left text use them.
// Zero-width space, invisible operators, bidirectional embeddings, overrides and isolates, tag characters and a byte order mark after the start.
const hiddenUnicode = /[\u200B\u2060-\u2064\u202A-\u202E\u2066-\u2069\u{E0000}-\u{E007F}]|(?<!^)\uFEFF/u;
// The flag emoji of England, Scotland and Wales are spelled in tag characters, so they become their base flag before the test, keeping a later BOM off the start.
const subdivisionFlag =
  /\u{1F3F4}(?:\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}|\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}|\u{E0067}\u{E0062}\u{E0077}\u{E006C}\u{E0073})\u{E007F}/gu;
// A download with an argument run by a shell, in POSIX shells or PowerShell: piped into it, also across backslash line breaks or through env
// (a pipe escaped for a Markdown table counts, but not as the argument; sudo may carry options, with the value of those that take one),
// or read by it through process substitution, `-c "$(...)"` or `iex (...)`; a `.` before the shell name is a file extension, not a shell.
const pipeToShell = [
  /\b(?:curl|wget|iwr|irm|Invoke-WebRequest|Invoke-RestMethod)[ \t]+(?:\\\r?\n[ \t]*)*(?!\\\|)[^\s|](?:[^\n|]|\\\r?\n){0,200}\|(?:[ \t]|\\\r?\n)*(?:sudo(?:[ \t]+-[CDghpRrTtUu][ \t]+[^\s-]\S*|[ \t]+-\S+)*[ \t]+)?(?:(?:\/\S*\/)?env(?:[ \t]+(?:-\S+|\w+=\S*))*[ \t]+)?(?:\/\S*\/)?(?:bash|zsh|sh|iex|Invoke-Expression)(?![\w-])/i,
  /(?<![\w.-])(?:bash|zsh|sh)(?:(?:[ \t]+-[a-z]+)*[ \t]+(?:<[ \t]*)?<\(|(?:[ \t]+-[a-z]+)*?[ \t]+-[a-z]*c[ \t]+["']?\$\()[ \t]*(?:curl|wget)[ \t]+[^\s)]/i,
  /(?<![\w.-])(?:iex|Invoke-Expression)[ \t]*(?:\$?\([ \t]*){1,2}(?:iwr|irm|Invoke-WebRequest|Invoke-RestMethod)[ \t]+[^\s)]/i,
];
// Claude Code's and Codex's switches that skip permission prompts.
const permissionBypass =
  /--dangerously-skip-permissions|\bbypassPermissions\b|--dangerously-bypass-approvals-and-sandbox/;

/** The checks of a SKILL.md that read any part of its text, such as one line with the lines it continues into. */
export function textChecks(text: string) {
  return {
    hiddenUnicode: hiddenUnicode.test(text.replace(subdivisionFlag, '\u{1F3F4}')),
    pipeToShell: pipeToShell.some((pattern) => pattern.test(text)),
    permissionBypass: permissionBypass.test(text),
  };
}

/**
 * The facts of a SKILL.md; its name and license are read, its body is only counted and checked for the files it names
 * against the entries of the skill folder.
 */
export function analyzeSkill(text: string, entries: readonly FolderEntry[]) {
  const frontmatter = readFrontmatter(text);
  return {
    ...nameFields(frontmatter),
    declaredLicense: textField(frontmatter, 'license'),
    frontmatterFields: frontmatterFields(frontmatter),
    bodyLines: bodyLines(frontmatter),
    tokens: tokenEstimate(frontmatter),
    allowedTools: skillToolClasses(frontmatter),
    unrestrictedBash: unrestrictedBash(frontmatter.fields.get('allowed-tools')),
    agents: skillAgents(frontmatter),
    unknownFields: unknownFields(frontmatter, 'skill').length > 0,
    missingFiles: missingFiles(text, entries).length > 0,
    unknownTools: unknownTools(frontmatter.fields.get('allowed-tools')).length > 0,
    duplicateInstructions: duplicatesInstructions(text),
    ...textChecks(text),
  };
}

/** The size a reader takes in: the words of the SKILL.md and the non-blank lines of its scripts. */
export function readSize(skillMd: string, scripts: readonly { text: string }[]) {
  return {
    words: skillMd.split(/\s+/).filter((word) => word !== '').length,
    scriptLines: scripts.reduce(
      (sum, { text }) => sum + text.split('\n').filter((line) => line.trim() !== '').length,
      0,
    ),
  };
}
