// A fence opens with three or more backticks, whose info string holds none, or tildes, and closes with at least as many
// of the same character.
const fenceOpen = /^ {0,3}(?:(`{3,})([^`]*)|(~{3,})([^\n]*))$/;
const fenceClose = /^ {0,3}(`{3,}|~{3,})\s*$/;

type Line = { line: number; text: string };

interface Fence {
  fence: string;
  info: string;
}

/** A line of a fenced code block: the block's info string, and whether the line opens or closes the block. */
interface FencedLine {
  info: string;
  delimiter: boolean;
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

/** The numbers of the lines inside fenced code blocks, fence lines included. */
export const fencedLines = (lines: readonly Line[]): Set<number> => new Set(fencedBlocks(lines).keys());

function fenceOf(text: string): Fence | undefined {
  const [, ticks, tickInfo, tildes, tildeInfo] = fenceOpen.exec(text) ?? [];
  const fence = ticks ?? tildes;
  return fence === undefined ? undefined : { fence, info: (tickInfo ?? tildeInfo ?? '').trim() };
}

function closes(text: string, fence: string): boolean {
  const close = fenceClose.exec(text)?.[1];
  return close !== undefined && close[0] === fence[0] && close.length >= fence.length;
}
