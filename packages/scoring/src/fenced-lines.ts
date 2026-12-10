// A fence opens with three or more backticks, whose info string holds none, or tildes, and closes with at least as many
// of the same character.
const fenceOpen = /^ {0,3}(?:(`{3,})[^`]*|(~{3,})[^\n]*)$/;
const fenceClose = /^ {0,3}(`{3,}|~{3,})\s*$/;

/** The numbers of the lines inside fenced code blocks, fence lines included. */
export function fencedLines(lines: readonly { line: number; text: string }[]): Set<number> {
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
