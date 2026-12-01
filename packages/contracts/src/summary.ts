import { z } from 'zod';
import { dateTime } from './fields.ts';

// The Directory's own words, generated from an item's text: plain text, so no link, markup or claim reaches the site.

const maxSentences = 2;
// A full stop, question or exclamation mark before a space or the end closes a sentence.
const sentenceEnd = /[.!?](?=\s|$)/g;
// A scheme, a www. host, a mail address, an HTML entity or a host name with a common top-level domain.
const link =
  /[a-z][a-z0-9+.-]*:\/\/|\bwww\.|@[a-z0-9-]+\.[a-z]|&#?[a-z0-9]+;|\b[a-z0-9-]+\.(?:com|org|net|io|dev|ai|app|sh|co|gg|xyz)\b/i;
// Words that state a verdict on the item, such as its safety or an endorsement, rather than what it does.
const claim =
  /\b(?:safe|safely|trusted|trustworthy|official|officially|endorsed|certified|verified|approved|recommended)\b/i;
// Neither end is a space; no character is a control character, a line break, an angle bracket or a Markdown mark.
const plain = /^[^\s<>[\]`*_#|~\\](?:[^\p{Cc}\u2028\u2029<>[\]`*_#|~\\]*[^\s<>[\]`*_#|~\\])?$/u;

export const summaryText = z
  .string()
  .max(300)
  .regex(plain)
  .superRefine((text, context) => {
    const sentences = text.match(sentenceEnd)?.length ?? 0;
    if (sentences > maxSentences)
      context.addIssue({ code: 'custom', message: `more than ${maxSentences} sentences`, input: text });
    if (link.test(text)) context.addIssue({ code: 'custom', message: 'a link or an HTML entity', input: text });
    if (claim.test(text)) context.addIssue({ code: 'custom', message: 'a claim about the item', input: text });
  })
  .describe(
    'At most two sentences and 300 characters of plain text: no line break, Markdown or HTML, no link, mail address or host name, and no word that claims safety, official status or endorsement.',
  );

export const summaryModel = z.string().regex(/^[a-z0-9][a-z0-9.-]{0,63}$/);

export const itemSummary = z
  .strictObject({
    text: summaryText,
    model: summaryModel.describe('The model that wrote the summary, as its API names it.'),
    sourceHash: z
      .string()
      .regex(/^[0-9a-f]{64}$/)
      .describe('The content hash of the source text the model read, after it was cut to the input cap.'),
    generatedAt: dateTime,
  })
  .describe(
    "What the item does in the Directory's own words, generated from its README, its SKILL.md or its own file; never copied.",
  );

export type ItemSummary = z.infer<typeof itemSummary>;
