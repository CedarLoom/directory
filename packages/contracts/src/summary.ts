import { z } from 'zod';
import { dateTime } from './fields.ts';

// The Directory's own words, generated from an item's text: plain text, so no link, markup or claim reaches the site.

const maxSentences = 2;
// A full stop, question or exclamation mark before a space or the end closes a sentence; text after the last one is
// another sentence.
const sentenceEnd = /[.!?](?=\s|$)/g;
// A scheme, a www. host, a mail address, an HTML entity or a host name: a letter or digit, a full stop of any script
// (the ideographic and fullwidth ones too), then two letters; a file name such as SKILL.md looks the same and is refused.
const link =
  /[a-z][a-z0-9+.-]*:\/\/|\bwww\.|@[a-z0-9-]+\.[a-z]|&#?[a-z0-9]+;|[\p{L}\p{N}][.\u0589\u06D4\u2024\u3002\uFE12\uFE52\uFF0E\uFF61]\p{L}{2}/iu;
// Words that state a verdict on the item, such as its safety or an endorsement, rather than what it does.
const claim =
  /\b(?:safe|safely|trusted|trustworthy|official|officially|endorsed|certified|verified|approved|recommended|vetted|audited|guaranteed|guarantees?|harmless|best|popular)\b/i;
// Neither end is a space; no character is a control character, a line break, an angle bracket or a Markdown mark.
const plain = /^[^\s\p{Cc}<>[\]`*_#|~\\](?:[^\p{Cc}\u2028\u2029<>[\]`*_#|~\\]*[^\s\p{Cc}<>[\]`*_#|~\\])?$/u;

export const summaryText = z
  .string()
  .max(300)
  .regex(plain)
  .superRefine((text, context) => {
    const sentences = (text.match(sentenceEnd)?.length ?? 0) + (/[.!?]$/.test(text) ? 0 : 1);
    if (sentences > maxSentences)
      context.addIssue({ code: 'custom', message: `more than ${maxSentences} sentences`, input: text });
    if (link.test(text)) context.addIssue({ code: 'custom', message: 'a link or an HTML entity', input: text });
    if (claim.test(text)) context.addIssue({ code: 'custom', message: 'a claim about the item', input: text });
  })
  .describe(
    'At most two sentences and 300 characters of plain text: no line break, Markdown or HTML, no link, mail address, host name or dotted name such as a file name, and no word that claims safety, official status, endorsement or rank.',
  );

export const summaryModel = z.string().regex(/^[a-z0-9][a-z0-9.-]{0,63}$/);

const sourceHash = z
  .string()
  .regex(/^[0-9a-f]{64}$/)
  .describe('The content hash of the source text the model read, after it was cut to the input cap.');

const model = summaryModel.describe('The model asked for the summary, as its API names it.');

export const itemSummary = z
  .strictObject({
    text: summaryText,
    model,
    sourceHash,
    generatedAt: dateTime,
  })
  .describe(
    "What the item does in the Directory's own words, generated from its README, its SKILL.md or its own file; never copied.",
  );

export type ItemSummary = z.infer<typeof itemSummary>;

export const droppedSummary = z
  .strictObject({ model, sourceHash })
  .describe(
    'The model and source text of an item whose answer was dropped, so the same text goes to the same model again only once it changes.',
  );

export type DroppedSummary = z.infer<typeof droppedSummary>;
