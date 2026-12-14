import { fencedBlocks, fencedLines } from './fenced-lines.ts';

// Fixed patterns, no model: each counts what a reader of the file can check, after the Agent Skills specification
// (https://agentskills.io/specification) and Anthropic's skill authoring checklist
// (https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices).

/** The lines of a Markdown text outside fenced code blocks. */
export function proseLines(text: string): string[] {
  const lines = text.split(/\r?\n/).map((line, index) => ({ line: index + 1, text: line }));
  const fenced = fencedLines(lines);
  return lines.filter(({ line }) => !fenced.has(line)).map((line) => line.text);
}

/** The number of fenced code blocks: each has an opening and a closing fence, the last maybe only an opening one. */
function fencedBlockCount(text: string): number {
  const lines = text.split(/\r?\n/).map((line, index) => ({ line: index + 1, text: line }));
  const fences = [...fencedBlocks(lines).values()].filter(({ delimiter }) => delimiter).length;
  return Math.ceil(fences / 2);
}

// One blank before the title, as `+` with a title of blanks and a carriage return backtracks quadratically.
const heading = /^ {0,3}#{1,6}[ \t](.*)$/s;
const headingTitle = (line: string): string | undefined => heading.exec(line)?.[1]?.trim();
const headings = (lines: readonly string[]): string[] => lines.flatMap((line) => headingTitle(line) ?? []);

const whenToUse = new RegExp(
  [
    String.raw`\b(?:use|apply|invoke|load|trigger)[ds]?\s+(?:proactively\s+)?(?:(?:it|this|this skill|this agent|the skill|them)\s+)?(?:when|for|if|before)\b`,
    String.raw`\bshould be used\b`,
    String.raw`\bwhen the user\b`,
    String.raw`\bwhen you\b`,
    String.raw`\bwhenever\b`,
    '适用于|时使用|使用场景|使用时机',
  ].join('|'),
  'i',
);

/** Whether a description says when to use the file, such as "Use when the user asks for a review". */
export function saysWhenToUse(description: string): boolean {
  return whenToUse.test(description);
}

const exampleHeading = /\bexamples?\b/i;
// A label line such as `Example:`, `Example 2: ...` or `**Example**`.
const exampleLabel = /^[ \t]*(?:[*_]{1,2})?examples?\b[^:\n]{0,40}(?::|[*_]{1,2}[ \t]*$)/i;

/** Fenced code blocks, and each Examples heading or Example label line, counting 1 each. */
export function exampleBlocks(body: string): number {
  const prose = proseLines(body);
  const labels = prose.filter((line) => {
    const title = headingTitle(line);
    return title === undefined ? exampleLabel.test(line) : exampleHeading.test(title);
  });
  return fencedBlockCount(body) + labels.length;
}

const orderedItem = /^[ \t]*\d{1,9}[.)][ \t]+\S/;
const stepHeading = /^(?:step\s*\d+|\d{1,9}[.)])(?:\s|:|$)/i;

/** The ordered list items and step headings, such as `## Step 1` or `### 2. Build`. */
export function stepCount(body: string): number {
  const prose = proseLines(body);
  return (
    prose.filter((line) => orderedItem.test(line)).length +
    headings(prose).filter((title) => stepHeading.test(title)).length
  );
}

const limitsHeading =
  /\b(?:limits?|limitations?|caveats?|pitfalls?|gotchas?|edge[ -]cases?|anti-?patterns?|warnings?|troubleshooting|what to avoid|when not to use)\b/i;
const prohibition = /^[ \t]*(?:[-*+]|\d{1,9}[.)])[ \t]+(?:[*_]{1,2})?(?:never|don't|don’t|do not|avoid|must not)\b/i;
const notForUse = /\b(?:do not|don't|don’t)\s+use\s+(?:this|it)\b/i;

/** Whether the body states limits: a heading on them, two list items that forbid something, or a phrase such as "do not use this". */
export function statesLimits(body: string): boolean {
  const prose = proseLines(body);
  return (
    headings(prose).some((title) => limitsHeading.test(title)) ||
    prose.filter((line) => prohibition.test(line)).length >= 2 ||
    prose.some((line) => notForUse.test(line))
  );
}

const installHeading = /\b(?:install(?:ation|ing)?|set ?up|getting started)\b/i;
const usageHeading = /\b(?:usage|examples?|commands?|skills?)\b/i;

/** Whether a README has a heading on install, setup or getting started, and one on usage, examples, commands or skills. */
export function readmeSignals(readme: string | undefined) {
  const titles = headings(proseLines(readme ?? ''));
  return {
    readmeInstall: titles.some((title) => installHeading.test(title)),
    readmeUsage: titles.some((title) => usageHeading.test(title)),
  };
}

/** A skill, agent or command file of a plugin, with its frontmatter description and body. */
export interface ComponentText {
  component: 'skill' | 'agent' | 'command';
  description: string;
  body: string;
}

// A user starts a command by name, so a description that says what it does is enough.
const commandDescription = 20;
// The README stands in for component files at half a share at most.
const readmeShare = 0.5;

const share = (part: number, whole: number): number => Math.round((part / whole) * 100) / 100;

/**
 * The share of a plugin's skill, agent and command files that say when to use them, and that show 2 examples; without
 * such files, the README's description of use and its examples count half.
 */
export function componentShares(files: readonly ComponentText[], readme: string | undefined) {
  if (files.length === 0) {
    const text = readme ?? '';
    return {
      componentWhenShare: saysWhenToUse(text) ? readmeShare : 0,
      componentExampleShare: exampleBlocks(text) >= 2 ? readmeShare : 0,
    };
  }
  const says = ({ component, description }: ComponentText) =>
    component === 'command' ? description.length >= commandDescription : saysWhenToUse(description);
  return {
    componentWhenShare: share(files.filter(says).length, files.length),
    componentExampleShare: share(files.filter(({ body }) => exampleBlocks(body) >= 2).length, files.length),
  };
}
