// Exact ASCII equals in the summary contract: quotation marks, Unicode hyphens, en dash and NBSP.
const safeCharacters: Record<string, string> = {
  '\u00A0': ' ',
  '\u2010': '-',
  '\u2011': '-',
  '\u2013': '-',
  '\u2018': "'",
  '\u2019': "'",
  '"': "'",
  '\u201C': "'",
  '\u201D': "'",
};
const safeCharacterPattern = /[\u00A0\u2010\u2011\u2013\u2018\u2019"\u201C\u201D]/g;
// An em dash sets a clause apart like a spaced hyphen; spaced, it never joins the words beside it into one.
const emDash = /\s*\u2014\s*/g;

/** Replaces characters that have an exact safe ASCII equal in the summary contract, leaving every word unchanged. */
export function withSafeCharacters(text: string): string {
  return text
    .replaceAll(emDash, ' - ')
    .replaceAll(safeCharacterPattern, (character) => safeCharacters[character] ?? character)
    .trim();
}
