interface Span {
  start: number;
  end: number;
  code: string;
}

/** Whether a backslash escapes the character at the index: an odd number of backslashes precedes it. */
function escaped(text: string, index: number): boolean {
  let start = index;
  while (text[start - 1] === '\\') start--;
  return (index - start) % 2 === 1;
}

/**
 * The code spans of a text as CommonMark reads them: a run of backticks up to the next run of the same length. Outside
 * a code span, a backslash escapes the first backtick of a run; inside one, it is literal.
 */
function spans(text: string): Span[] {
  const runs = [...text.matchAll(/`+/g)].map((match) => ({ index: match.index, length: match[0].length }));
  // The runs of each length in order, read by a cursor that only moves forward, so the scan stays linear.
  const ofLength = new Map<number, { at: number[]; cursor: number }>();
  for (const [at, { length }] of runs.entries()) {
    const list = ofLength.get(length) ?? { at: [], cursor: 0 };
    list.at.push(at);
    ofLength.set(length, list);
  }
  const closing = (length: number, after: number): number | undefined => {
    const list = ofLength.get(length);
    if (list === undefined) return undefined;
    while ((list.at[list.cursor] ?? Infinity) <= after) list.cursor++;
    return list.at[list.cursor];
  };
  const found: Span[] = [];
  for (let at = 0; at < runs.length; at++) {
    const run = runs[at];
    if (run === undefined) continue;
    const open = escaped(text, run.index) ? { index: run.index + 1, length: run.length - 1 } : run;
    const closeAt = open.length === 0 ? undefined : closing(open.length, at);
    const close = closeAt === undefined ? undefined : runs[closeAt];
    if (closeAt === undefined || close === undefined) continue;
    found.push({
      start: open.index,
      end: close.index + close.length,
      code: text.slice(open.index + open.length, close.index),
    });
    at = closeAt;
  }
  return found;
}

/** The text of each code span of a text. */
export const codeSpans = (text: string): string[] => spans(text).map(({ code }) => code);

/** The text with each code span replaced by a space. */
export function withoutCodeSpans(text: string): string {
  let rest = '';
  let at = 0;
  for (const { start, end } of spans(text)) {
    rest += `${text.slice(at, start)} `;
    at = end;
  }
  return rest + text.slice(at);
}
