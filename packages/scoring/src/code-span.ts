interface Span {
  start: number;
  end: number;
  code: string;
}

/** The code spans of a line as CommonMark reads them: a run of backticks up to the next run of the same length. */
function spans(line: string): Span[] {
  const runs = [...line.matchAll(/`+/g)].map((match) => ({ index: match.index, length: match[0].length }));
  // The next run of the same length for each run, found in one pass from the end, so the scan stays linear.
  const next: (number | undefined)[] = [];
  const last = new Map<number, number>();
  for (let index = runs.length - 1; index >= 0; index--) {
    const length = runs[index]?.length ?? 0;
    next[index] = last.get(length);
    last.set(length, index);
  }
  const found: Span[] = [];
  for (let index = 0; index < runs.length; index++) {
    const [open, closeAt] = [runs[index], next[index]];
    const close = closeAt === undefined ? undefined : runs[closeAt];
    if (open === undefined || closeAt === undefined || close === undefined) continue;
    found.push({
      start: open.index,
      end: close.index + close.length,
      code: line.slice(open.index + open.length, close.index),
    });
    index = closeAt;
  }
  return found;
}

/** The text of each code span of a line. */
export const codeSpans = (line: string): string[] => spans(line).map(({ code }) => code);

/** The line with each code span replaced by a space. */
export function withoutCodeSpans(line: string): string {
  let rest = '';
  let at = 0;
  for (const { start, end } of spans(line)) {
    rest += `${line.slice(at, start)} `;
    at = end;
  }
  return rest + line.slice(at);
}
