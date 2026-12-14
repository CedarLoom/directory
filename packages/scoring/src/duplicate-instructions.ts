import { proseLines } from './content-signals.ts';
import { frontmatterKeys, readFrontmatter } from './frontmatter.ts';

// Short lines, lead-ins and form fields, such as `Use the Bash tool to resolve:`, repeat on purpose in each step.
const minWords = 8;
const listMarker = /^(?:>[ \t]*)*(?:[-*+]|\d{1,9}[.)])[ \t]+/;
const sentenceEnd = /[.!]$/;
const skipped = /^(?:#|\||<!--|---|\*|_|>|\(|\[)/;

/** The text of an instruction sentence, without its list marker and blanks, or undefined for any other line. */
function instruction(line: string): string | undefined {
  const text = line.trim().replace(listMarker, '').replace(/\s+/g, ' ');
  if (skipped.test(text) || !sentenceEnd.test(text) || text.split(' ').length < minWords) return undefined;
  return text;
}

/**
 * Whether the frontmatter gives a key twice, of which a host may read either, or the body gives the same instruction
 * sentence twice outside code, which raises the `duplicate-instruction` flag.
 */
export function duplicatesInstructions(text: string): boolean {
  const keys = frontmatterKeys(text);
  if (new Set(keys).size < keys.length) return true;
  const seen = new Set<string>();
  for (const line of proseLines(readFrontmatter(text).body)) {
    const found = instruction(line);
    if (found === undefined) continue;
    if (seen.has(found)) return true;
    seen.add(found);
  }
  return false;
}
