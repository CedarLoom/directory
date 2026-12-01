import { z } from 'zod';
import { dateTime } from './fields.ts';

// The Directory's own words, generated from an item's text: plain text, so no link, markup or claim reaches the site.

const maxSentences = 2;
// A full stop, question or exclamation mark before a space or the end closes a sentence; text after the last one is
// another sentence.
const sentenceEnd = /[.!?](?=\s|$)/g;
// A scheme, a www. host, a mail address, an HTML entity, a host name (a letter or digit, a full stop, then two letters;
// a file name such as SKILL.md looks the same and is refused) or an IPv4 address.
const link =
  /[a-z][a-z0-9+.-]*:\/\/|\bwww\.|@[a-z0-9-]+\.[a-z]|&#?[a-z0-9]+;|[\p{L}\p{N}]\.\p{L}{2}|\b\d{1,3}(?:\.\d{1,3}){3}\b/iu;
// A host name written with spaces around its full stop: a space before a full stop, which no sentence has, or a word
// after a full stop that starts in lower case, as a sentence starts with a capital; an abbreviation such as e.g. or
// i.e. may go on in lower case.
const spacedHost = /[\p{L}\p{N}]\s+\.\s*\p{L}{2,}\b|(?<!\p{L}\.)[\p{L}\p{N}]\.\s+\p{Ll}{2,}\b/u;
// Word stems that state a verdict on the item, such as its safety or an endorsement, rather than what it does.
const claim =
  /\b(?:safe|endors|recommend|certif|trust|vet(?:s|ted|ting)?\b|guarant|harmless\b|malware-free\b|top-rated\b|best\b|popular\b|official|verified\b|approved\b|audited\b)/i;
// Plain English text: printable ASCII and the Latin-1 and Latin Extended-A letters, so no invisible or format
// character, no look-alike letter of another script and no other full stop.
const letters = /^[\u0020-\u007E\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u017F]*$/;
// Neither end is a space; no character is an angle bracket or a Markdown mark.
const plain = /^[^\s<>[\]`*_#|~\\](?:[^<>[\]`*_#|~\\]*[^\s<>[\]`*_#|~\\])?$/;

export const summaryText = z
  .string()
  .max(300)
  .regex(letters)
  .regex(plain)
  .superRefine((text, context) => {
    const sentences = (text.match(sentenceEnd)?.length ?? 0) + (/[.!?]$/.test(text) ? 0 : 1);
    if (sentences > maxSentences)
      context.addIssue({ code: 'custom', message: `more than ${maxSentences} sentences`, input: text });
    if (link.test(text) || spacedHost.test(text))
      context.addIssue({ code: 'custom', message: 'a link or an HTML entity', input: text });
    if (claim.test(text)) context.addIssue({ code: 'custom', message: 'a claim about the item', input: text });
  })
  .describe(
    'At most two sentences and 300 characters of plain English text in printable ASCII and Latin letters: no line break, Markdown or HTML, no link, mail address, host name, IP address or dotted name such as a file name, each sentence starting with a capital letter, and no word that claims safety, trust, official status, endorsement or rank.',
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
