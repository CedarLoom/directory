import type { ItemRecord, Kind } from '../data-types.ts';
import { kindPaths } from '../vocabulary.ts';

/** The path of an item's badge below the site root, next to the item page. */
export function badgePath(kind: Kind, id: string): string {
  return `${kindPaths[kind]}/${id}/badge.svg`;
}

const escapes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };

// Author text lands in an SVG the site serves: unescaped, a name could add markup or script.
function escaped(text: string): string {
  return text.replace(/[&<>"']/g, (char) => escapes[char] ?? char);
}

// shortcut: a fixed width per character, which textLength then fits exactly; measure glyphs if labels get long.
const charWidth = 7;
const padding = 6;

/**
 * The badge of an item: its score total, the rubric version and the rated commit on opaque fills with white text, so it
 * reads on light and dark pages alike.
 */
export function scoreBadge(record: Pick<ItemRecord, 'name' | 'score'> & { ratedCommit?: string | undefined }): string {
  const label = 'CedarLoom Directory';
  const { name, score, ratedCommit } = record;
  let value = 'not scored';
  let title = `${name}: not scored yet in the CedarLoom Directory`;
  if (score !== undefined) {
    const total = Math.round(score.total * 10) / 10;
    const commit = ratedCommit === undefined ? '' : ratedCommit.slice(0, 7);
    value = `${total}/100 · rubric ${score.rubric.version}${commit === '' ? '' : ` · ${commit}`}`;
    title = `${name}: score ${total} of 100 in the CedarLoom Directory, rubric ${score.rubric.kind} ${score.rubric.version}${commit === '' ? '' : `, rated at commit ${commit}`}`;
  }
  const labelWidth = label.length * charWidth + 2 * padding;
  const valueWidth = value.length * charWidth + 2 * padding;
  const width = labelWidth + valueWidth;
  const text = (content: string, x: number, length: number) =>
    `<text x="${x}" y="14" textLength="${length}" lengthAdjust="spacingAndGlyphs">${escaped(content)}</text>`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="20" role="img" aria-label="${escaped(title)}">`,
    `<title>${escaped(title)}</title>`,
    `<rect width="${labelWidth}" height="20" fill="#3b4250"/>`,
    `<rect x="${labelWidth}" width="${valueWidth}" height="20" fill="#1d6b4c"/>`,
    '<g fill="#ffffff" font-family="Verdana,DejaVu Sans,sans-serif" font-size="11">',
    text(label, padding, label.length * charWidth),
    text(value, labelWidth + padding, value.length * charWidth),
    '</g>',
    '</svg>',
  ].join('');
}
