/** Where a value lies in a JSON text: the offset of its first character and the offset after its last. */
interface Span {
  start: number;
  end: number;
}

const skipSpace = (text: string, at: number): number => {
  const length = text.slice(at).search(/\S/);
  return length === -1 ? text.length : at + length;
};

/** The offset after the string that opens at `at`. */
function stringEnd(text: string, at: number): number {
  let index = at + 1;
  while (text[index] !== '"') index += text[index] === '\\' ? 2 : 1;
  return index + 1;
}

/** The offset after the value that starts at `at`. */
function valueEnd(text: string, at: number): number {
  if (text[at] === '"') return stringEnd(text, at);
  if (text[at] !== '{' && text[at] !== '[') {
    const length = text.slice(at).search(/[\s,\]}]/);
    return length === -1 ? text.length : at + length;
  }
  return containerEnd(text, at);
}

/** The offset after the object or array that opens at `at`. */
function containerEnd(text: string, at: number): number {
  let [index, depth] = [at, 0];
  do {
    const char = text[index];
    if (char === '"') {
      index = stringEnd(text, index);
      continue;
    }
    if (char === '{' || char === '[') depth++;
    else if (char === '}' || char === ']') depth--;
    index++;
  } while (depth > 0);
  return index;
}

/** The start of each entry of the object or array that opens at `at`, with its key in an object. */
function entries(text: string, at: number): { key?: string; start: number }[] {
  const found: { key?: string; start: number }[] = [];
  const object = text[at] === '{';
  let index = skipSpace(text, at + 1);
  while (text[index] !== '}' && text[index] !== ']') {
    let key: string | undefined;
    if (object) {
      const keyEnd = stringEnd(text, index);
      key = String(JSON.parse(text.slice(index, keyEnd)));
      index = skipSpace(text, skipSpace(text, keyEnd) + 1);
    }
    found.push(key === undefined ? { start: index } : { key, start: index });
    index = skipSpace(text, valueEnd(text, index));
    if (text[index] === ',') index = skipSpace(text, index + 1);
  }
  return found;
}

/**
 * The spans of the object at the key path of a valid JSON text, or of each object of the array there, as a manifest
 * value holds its configuration inline; a duplicate key counts at its last place, as `JSON.parse` reads it.
 */
function objectSpans(text: string, path: readonly string[]): Span[] {
  let at: number | undefined = skipSpace(text, 0);
  for (const key of path) {
    if (at === undefined || text[at] !== '{') return [];
    at = entries(text, at).findLast((entry) => entry.key === key)?.start;
  }
  if (at === undefined) return [];
  const starts = text[at] === '[' ? entries(text, at).map(({ start }) => start) : [at];
  return starts.filter((start) => text[start] === '{').map((start) => ({ start, end: valueEnd(text, start) }));
}

const lineBreaks = (stretch: string) => stretch.replaceAll(/[^\n]/g, '');

/**
 * The objects at the key paths of a valid JSON text, with every other character but its line breaks left out, so each
 * line of an object keeps its number; a space parts two objects.
 */
export function objectsText(text: string, paths: readonly (readonly string[])[]): string {
  const spans = paths.flatMap((path) => objectSpans(text, path)).toSorted((one, other) => one.start - other.start);
  let [kept, from] = ['', 0];
  for (const { start, end } of spans) {
    kept += `${lineBreaks(text.slice(from, start))} ${text.slice(start, end)}`;
    from = end;
  }
  return kept + lineBreaks(text.slice(from));
}
