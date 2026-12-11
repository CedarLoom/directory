import { type instructionType, maxInstructionEntries } from '@directory/contracts';
import { fencedBlocks, mapBlock } from '@directory/scoring';
import type { z } from 'zod';
import { byCodeUnits } from './code-unit-order.ts';
import { recordPath } from './instruction-changes.ts';
import { checkedLength, linesOf, type SkillFile } from './skill-safety.ts';

type InstructionType = z.infer<typeof instructionType>;

/** A line that runs a command, names a URL, writes a file or requests a tool; the line's text is never written. */
interface Instruction {
  type: InstructionType;
  path: string;
  line: number;
}

// A code block marked as a shell or a terminal session, by the first word of its info string.
const shellBlock = /^(?:bash|sh|shell|zsh|fish|console|terminal|shell-session|powershell|pwsh|ps1|cmd|bat)$/i;
// A script that a shell runs, by its extension or its shebang line.
const shellScript = /\.(?:sh|bash|zsh|fish|ps1|psm1|cmd|bat)$/i;
const shellShebang = /^#!.*\b(?:sh|bash|zsh|fish|pwsh)\b/;
const url = /\bhttps?:\/\/\S/i;
// A redirection to a file other than /dev/null or PowerShell's $null, a command that writes, moves or removes files, or an in-place edit.
const shellWrite = [
  /(?<![<>=-])(?:>{1,2}|>\|)[ \t]*(?![&>=(|])(?!(?:\/dev\/null|\$null)(?:$|[\s;&|)]))\S/,
  /(?:^|[\s;&|(])(?:tee|touch|mkdir|cp|mv|rm|dd)[ \t]+\S/,
  /\bsed\b[^\n]*[ \t](?:-i\b|--in-place\b)/,
  /\b(?:Set-Content|Add-Content|Out-File|New-Item|Copy-Item|Move-Item|Remove-Item)\b/i,
];
// File writes of the Node and Python standard libraries; a Node function called alone or on `fs`.
const codeWrite = [
  /(?:(?<![\w.])|\b(?:fs|fsp|fsPromises|promises)\.)(?:writeFile|writeFileSync|appendFile|appendFileSync|createWriteStream|copyFile|copyFileSync|rename|renameSync|unlink|unlinkSync|rmSync|mkdirSync)\s*\(/,
  /\.(?:write_text|write_bytes|unlink|rmdir|mkdir)\s*\(/,
  /\bopen\([^)]*,\s*(?:mode\s*=\s*)?(["'])[rbt]*(?:[wax]|\+)[rbt+]*\1/,
  /\b(?:os\.(?:remove|rename|replace|makedirs|mkdir)|shutil\.(?:copy\w*|move|rmtree))\s*\(/,
];
// A sentence that has the agent write, save or edit a named file; "never edit" forbids it.
const proseWrite =
  /(?<!(?:\bnever|\bnot|n't)[ \t]+)\b(?:write|save|create|append|overwrite|edit)s?\b[^\n`]{0,40}`[^`\s]*[\w-]\.[A-Za-z0-9]{1,8}`/i;
// A Claude Code tool named as a tool, or an MCP tool by its full name.
const proseTool =
  /`?\b(?:Bash|Read|Write|Edit|MultiEdit|Glob|Grep|WebFetch|WebSearch|Task|Agent|NotebookEdit|TodoWrite)`?[ \t]+tools?\b|\bmcp__[\w-]+__[\w-]+/;
// A shell comment; an escaped character or a quoted string, matched first and kept, holds a `#` as text.
const shellComment = /(\\.|"(?:[^"\\]|\\.)*"|'[^']*')|(?:^|\s)#.*/g;
// The key line of `allowed-tools` with a value other than an empty list or string or null, or an item of its block list.
const toolValue = /^allowed-tools:[ \t]*(?!\[[ \t]*\]|""|''|#|(?:~|null)[ \t]*(?:#|$))\S|^[ \t]*-[ \t]+\S/;

const any = (patterns: readonly RegExp[], text: string) =>
  patterns.some((pattern) => pattern.test(text.slice(0, checkedLength)));
const isComment = (text: string) => /^\s*(?:#|\/\/|REM\b)/i.test(text);
const isStatement = (text: string) => text.trim() !== '' && !isComment(text);

/** The instructions of one line: each type whose check holds, in type order. */
function found(path: string, line: number, checks: readonly [InstructionType, boolean][]): Instruction[] {
  return checks.filter(([, holds]) => holds).map(([type]) => ({ type, path, line }));
}

const isShellBlock = (block: { info: string } | undefined) =>
  block !== undefined && shellBlock.test(block.info.split(/\s/)[0] ?? '');

/** The instructions of SKILL.md: shell lines of its code blocks, URLs, file writes and tool requests. */
function skillMdInstructions(text: string): Instruction[] {
  const lines = linesOf('SKILL.md', text);
  const blocks = fencedBlocks(lines);
  const field = mapBlock(text, 'allowed-tools');
  // YAML allows block list items at the key's column, where `mapBlock` ends; read on over them and their indented lines.
  const after = lines.slice(field.at(-1)?.line ?? lines.length);
  const end = after.findIndex((entry) => !/^(?:-(?:[ \t]|$)|[ \t#]|$)/.test(entry.text));
  const tools = new Set(
    [...field, ...after.slice(0, end === -1 ? undefined : end)]
      .filter((entry) => toolValue.test(entry.text))
      .map((entry) => entry.line),
  );
  const requestsTool = (line: number, lineText: string, code: boolean) =>
    tools.has(line) || (!code && any([proseTool], lineText));
  let continued = false;
  return lines.flatMap(({ line, text: lineText }) => {
    const block = blocks.get(line);
    if (block?.delimiter === true) {
      continued = false;
      return [];
    }
    const code = block !== undefined;
    const shell = isShellBlock(block);
    const command = shell && isStatement(lineText) && !continued;
    // A comment ends at its line, so a backslash in it continues nothing, nor does an escaped backslash.
    continued =
      shell &&
      (command || continued) &&
      /(?<!\\)(?:\\\\)*\\\s*$/.test(lineText.replace(shellComment, (_, kept?: string) => kept ?? ''));
    return found('SKILL.md', line, [
      ['command', command],
      ['url', url.test(lineText)],
      ['file-write', writes(lineText, { code, shell })],
      ['tool-request', requestsTool(line, lineText, code)],
    ]);
  });
}

function writes(text: string, { code, shell }: { code: boolean; shell: boolean }): boolean {
  if (!code) return any([proseWrite], text);
  if (isComment(text)) return false;
  return (shell && any(shellWrite, text)) || any(codeWrite, text);
}

/** The instructions of a script: URLs and file writes; each of its lines runs, so none is listed as a command. */
function scriptInstructions({ path: file, text }: SkillFile): Instruction[] {
  const path = recordPath(file);
  const shell = shellScript.test(file) || shellShebang.test(text.split('\n', 1)[0] ?? '');
  return linesOf(path, text).flatMap(({ line, text: lineText }) =>
    found(path, line, [
      ['url', url.test(lineText)],
      ['file-write', writes(lineText, { code: true, shell })],
    ]),
  );
}

/**
 * Every instruction of a skill, counted by type, and the first hundred by file (SKILL.md, then the scripts in code unit
 * order), line and type.
 */
export function instructionList(skillMd: string, scripts: readonly SkillFile[]) {
  const entries = [
    ...skillMdInstructions(skillMd),
    ...scripts.toSorted((a, b) => byCodeUnits(a.path, b.path)).flatMap(scriptInstructions),
  ];
  // Scripts that share the entry `scripts/` can repeat a line and type, which the list names and counts once.
  const all = [...new Map(entries.map((entry) => [`${entry.path}:${entry.line}:${entry.type}`, entry])).values()];
  const count = (type: InstructionType) => all.filter((entry) => entry.type === type).length;
  return {
    counts: {
      command: count('command'),
      url: count('url'),
      'file-write': count('file-write'),
      'tool-request': count('tool-request'),
    },
    lines: all.slice(0, maxInstructionEntries),
  };
}
