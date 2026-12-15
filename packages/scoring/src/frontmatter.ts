import { authorKeys, itemName, keyword } from '@directory/contracts';
import { z } from 'zod';

/** A Markdown file split into its YAML frontmatter fields and its body. */
export interface Frontmatter {
  /** Top-level keys in file order: a string, or a list for a flow or block list. */
  fields: Map<string, string | string[]>;
  /** Characters between the `---` lines. */
  metadataLength: number;
  body: string;
}

const opening = /^\uFEFF?---\r?\n/;
const closing = /^---[ \t]*$/m;
// With `s`, `.` also takes a lone `\r`, so a line holding one matches without backtracking over the run of blanks.
const keyLine = /^([A-Za-z][\w-]*):(?:[ \t]+(.*))?$/s;
const listItem = /^[ \t]*-[ \t]+(.*)$/s;

/** Index of the closing quote of a YAML single- or double-quoted value, or -1 if unquoted or unclosed. */
function closingQuote(raw: string): number {
  const quote = raw[0];
  if (quote !== '"' && quote !== "'") return -1;
  for (let index = 1; index < raw.length; index += 1) {
    const char = raw[index];
    if (quote === '"' && char === '\\') {
      index += 1;
      continue;
    }
    if (char !== quote) continue;
    if (quote === "'" && raw[index + 1] === "'") {
      index += 1;
      continue;
    }
    return index;
  }
  return -1;
}

function unquote(value: string): string {
  const trimmed = value.trim();
  const close = closingQuote(trimmed);
  return close !== -1 && close === trimmed.length - 1 ? trimmed.slice(1, -1) : trimmed;
}

/** The value without its comment: a `#` at its start or after a blank starts one, outside quotes. */
function uncommented(raw: string): string {
  if (raw.startsWith('#')) return '';
  if (raw.startsWith('"') || raw.startsWith("'")) {
    const close = closingQuote(raw);
    return close !== -1 && /^[ \t]+#/.test(raw.slice(close + 1)) ? raw.slice(0, close + 1) : raw;
  }
  // One scan for ` #`, as `/\s+#.*$/` is quadratic on a run of blanks.
  const comment = raw.search(/\s#/);
  return comment === -1 ? raw : raw.slice(0, comment).trimEnd();
}

function inlineValue(value: string): string | string[] {
  if (/^\[.*\]$/.test(value))
    return value
      .slice(1, -1)
      .split(',')
      .map(unquote)
      .filter((item) => item !== '');
  return unquote(value);
}

// A block scalar header, with its optional chomping and indentation indicators; its text follows on indented lines.
const blockScalar = /^[|>][1-9+-]{0,2}$/;
const commentLine = /^\s*#/;

/** Adds a block list item to the key above it when that key opened a list. */
function addListItem(fields: Map<string, string | string[]>, key: string, line: string): void {
  const [, item] = listItem.exec(line) ?? [];
  if (item === undefined) return;
  const list = fields.get(key);
  // Appended in place: a copy per item is quadratic on a long list.
  if (Array.isArray(list)) list.push(unquote(item));
  else if (list === '') fields.set(key, [unquote(item)]);
}

const continuation = /^[ \t]+(\S.*)$/s;

/** Adds an indented line to the text of the key above it, joined by a space. */
function addTextLine(fields: Map<string, string | string[]>, key: string, line: string): void {
  const [, more] = continuation.exec(line) ?? [];
  const text = fields.get(key);
  if (more !== undefined && typeof text === 'string') fields.set(key, text === '' ? more : `${text} ${more}`);
}

/**
 * Reads the top-level keys only; nested maps are not parsed, as no stored fact needs them. A block scalar or a plain
 * value on indented lines reads as its lines joined by spaces, which keeps its length; under a key without a value,
 * `- ` lines form a block list. A comment line is skipped outside a block scalar, whose text it is part of.
 */
function readFields(block: string): Map<string, string | string[]> {
  const fields = new Map<string, string | string[]>();
  let current: OpenKey | undefined;
  for (const line of block.split(/\r?\n/)) {
    const [, key, value] = keyLine.exec(line) ?? [];
    if (key !== undefined) current = readKey(fields, key, value);
    else if (current !== undefined) addLine(fields, current, line);
  }
  return fields;
}

/** The key the next indented lines belong to: a key without a value may open a block list. */
interface OpenKey {
  key: string;
  empty: boolean;
  scalar: boolean;
}

function readKey(fields: Map<string, string | string[]>, key: string, value: string | undefined): OpenKey {
  const raw = uncommented(value?.trim() ?? '');
  const scalar = blockScalar.test(raw);
  fields.set(key, scalar ? '' : inlineValue(raw));
  return { key, empty: raw === '', scalar };
}

function addLine(fields: Map<string, string | string[]>, { key, empty, scalar }: OpenKey, line: string): void {
  if (!scalar && commentLine.test(line)) return;
  if (empty && listItem.test(line)) addListItem(fields, key, line);
  else addTextLine(fields, key, line);
}

/** The text between the `---` lines and the body after them, or undefined for a file without frontmatter. */
function splitFrontmatter(text: string): { block: string; body: string } | undefined {
  const open = opening.exec(text);
  const rest = open === null ? '' : text.slice(open[0].length);
  const close = closing.exec(rest);
  if (open === null || close === null) return undefined;
  return {
    block: rest.slice(0, close.index),
    body: rest.slice(close.index + close[0].length).replace(/^\r?\n/, ''),
  };
}

export function readFrontmatter(text: string): Frontmatter {
  const split = splitFrontmatter(text);
  if (split === undefined) return { fields: new Map(), metadataLength: 0, body: text };
  return { fields: readFields(split.block), metadataLength: split.block.length, body: split.body };
}

/** The top-level keys of the frontmatter in file order, each as often as it is given. */
export function frontmatterKeys(text: string): string[] {
  const block = splitFrontmatter(text)?.block ?? '';
  return block.split(/\r?\n/).flatMap((line) => keyLine.exec(line)?.[1] ?? []);
}

const blankOrComment = (line: string) => line.trim() === '' || commentLine.test(line);

/** The line of the top-level key `map`, which may hold a flow map, then its block map's lines with their indent, by line number. */
export function mapBlock(text: string, map: string): { line: number; text: string }[] {
  const lines = (splitFrontmatter(text)?.block ?? '').split(/\r?\n/);
  const start = lines.findIndex((line) => keyLine.exec(line)?.[1] === map);
  if (start === -1) return [];
  const end = lines.findIndex((line, index) => index > start && !blankOrComment(line) && !/^[ \t]/.test(line));
  // The block starts on the line after the opening `---`, the file's line 2.
  return lines
    .slice(start, end === -1 ? undefined : end)
    .map((line, index) => ({ line: start + index + 2, text: line }));
}

/** The lines of the block map under the top-level key `map` without its indent, and without blank and comment lines. */
function mapLines(text: string, map: string): string[] {
  const own = mapBlock(text, map)
    .slice(1)
    .map((line) => line.text)
    .filter((line) => !blankOrComment(line));
  const indent = /^[ \t]*/.exec(own[0] ?? '')?.[0] ?? '';
  return own.filter((line) => line.startsWith(indent)).map((line) => line.slice(indent.length));
}

/**
 * The raw value of `key` in the block map under the top-level key `map`, with its quotes and comment, such as `true` for
 * `internal` under `metadata`; a flow map and deeper maps are not read.
 */
export function mapValue(text: string, map: string, key: string): string | undefined {
  // A line of a deeper map still starts with a blank, which no key line does.
  const lines = mapLines(text, map);
  return lines
    .map((line) => keyLine.exec(line))
    .find((found) => found?.[1] === key)?.[2]
    ?.trim();
}

// Token figures are estimates: characters divided by 4.
export function tokenEstimate({ metadataLength, body }: Frontmatter): { metadata: number; body: number } {
  return { metadata: Math.ceil(metadataLength / 4), body: Math.ceil(body.length / 4) };
}

// The YAML 1.2 core schema's spellings of true.
const yamlTrue = /^(?:true|True|TRUE)$/;
// Claude Code cuts a skill's description with `when_to_use` appended at this length: https://code.claude.com/docs/en/skills
const listedDescriptionCap = 1536;

/**
 * The tokens of the name and description a host lists in every turn so the model can pick the file. A skill or command
 * file appends `when_to_use` to its description, cut at Claude Code's cap, and lists nothing with
 * `disable-model-invocation: true`, as only the user starts it; an agent file lists its whole description.
 */
export function listingTokens(frontmatter: Frontmatter, format: 'skill' | 'agent'): number {
  const length = (key: string) => textField(frontmatter, key)?.length ?? 0;
  if (format === 'agent') return Math.ceil((length('name') + length('description')) / 4);
  if (yamlTrue.test(textField(frontmatter, 'disable-model-invocation') ?? '')) return 0;
  const description = Math.min(length('description') + length('when_to_use'), listedDescriptionCap);
  return Math.ceil((length('name') + description) / 4);
}

/** Lines of the body without trailing blank lines. */
export function bodyLines({ body }: Frontmatter): number {
  const trimmed = body.trimEnd();
  return trimmed === '' ? 0 : trimmed.split(/\r?\n/).length;
}

/** The field as one string; a list or a missing field gives undefined. */
export function textField(frontmatter: Frontmatter, key: string): string | undefined {
  const value = frontmatter.fields.get(key);
  return typeof value === 'string' && value !== '' ? value : undefined;
}

/** The `name` field as the item's name, when it passes the item name pattern. */
export function nameFields(frontmatter: Frontmatter) {
  const name = itemName.safeParse(textField(frontmatter, 'name'));
  return name.success ? { name: name.data } : {};
}

const fieldsInRecord = z.object({ frontmatterFields: authorKeys });

/** The keys that are keywords, in file order; more than a record holds throw a ZodError. */
export function frontmatterFields({ fields }: Frontmatter): string[] {
  const keys = [...fields.keys()].filter((key) => keyword.safeParse(key).success);
  return fieldsInRecord.parse({ frontmatterFields: keys }).frontmatterFields;
}
