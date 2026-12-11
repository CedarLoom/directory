import { z } from 'zod';
import { dateTime } from './fields.ts';

// The Directory's own words, generated from an item's text: plain text, so no link, markup or claim reaches the site.

const maxSentences = 2;
// English letters, digits, a space between words and basic punctuation, so no character of a link, an address, markup
// or another script fits.
const characters = /^[A-Za-z0-9,.'()!?;-](?:[A-Za-z0-9 ,.'()!?;-]*[A-Za-z0-9,.'()!?;-])?$/;
const sentenceEnd = /[.!?]/g;
// A full stop, question or exclamation mark closes a sentence: it follows a word and ends the text or comes before a
// space and the capital letter of the next sentence, so no host name, file name or number holds one.
const misplacedSentenceEnd = / [.!?]|[.!?](?!$| [A-Z])/;
// Seven digits in a row or a hexadecimal number, which a browser reads as an IPv4 address.
const addressNumber = /\d{7}|\b0x[0-9a-f]/i;
// Word stems that state a verdict on the item, such as its safety or an endorsement, rather than what it does.
const claim =
  /\b(?:safe|endors|recommend|certif|trust|vet(?:s|ted|ting)?\b|guarant|harmless\b|malware-free\b|top-rated\b|best\b|popular\b|official|verified\b|approved\b|audited\b)/i;

export const summaryText = z
  .string()
  .max(300)
  .regex(characters)
  .superRefine((text, context) => {
    const sentences = (text.match(sentenceEnd)?.length ?? 0) + (/[.!?]$/.test(text) ? 0 : 1);
    if (sentences > maxSentences)
      context.addIssue({ code: 'custom', message: `more than ${maxSentences} sentences`, input: text });
    if (misplacedSentenceEnd.test(text))
      context.addIssue({ code: 'custom', message: 'a full stop inside a word, a number or a sentence', input: text });
    if (addressNumber.test(text))
      context.addIssue({ code: 'custom', message: 'a number that reads as an IP address', input: text });
    if (claim.test(text)) context.addIssue({ code: 'custom', message: 'a claim about the item', input: text });
  })
  .describe(
    "At most two sentences and 300 characters of plain English text: only the letters A to Z and a to z, digits, spaces and the marks , . ' ( ) - ! ? ;, a full stop, question or exclamation mark only at the end of a sentence and each further sentence starting with a capital letter, no run of seven digits and no hexadecimal number, and no word that claims safety, trust, official status, endorsement or rank.",
  );

export const summaryModel = z.string().regex(/^[a-z0-9][a-z0-9.-]{0,63}$/);

const sourceHash = z
  .string()
  .regex(/^[0-9a-f]{64}$/)
  .describe(
    "The content hash of the source texts the model read: the item's own text, after it was cut to the input cap, its repository's description, or both; for prompt versions 1 and 2, the item's own text alone.",
  );

const model = summaryModel.describe('The model asked for the summary, as its API names it.');

const promptVersion = z
  .number()
  .int()
  .min(1)
  .describe('The version of the instructions the model got with the source text.');

export const itemSummary = z
  .strictObject({
    text: summaryText,
    model,
    promptVersion,
    sourceHash,
    generatedAt: dateTime,
  })
  .describe(
    "What the item does in the Directory's own words, generated from its README, its SKILL.md or its own file, its repository's description, or both; never copied.",
  );

export type ItemSummary = z.infer<typeof itemSummary>;

export const droppedSummary = z
  .strictObject({ model, promptVersion, sourceHash })
  .describe(
    'The model, instructions and source texts of an item whose answer was dropped, so the same texts go to the same model with the same instructions again only once one of them changes.',
  );

export type DroppedSummary = z.infer<typeof droppedSummary>;

export const fitReason = summaryText.describe(
  "Why the item has its CedarLoom fit label, in the Directory's own words or by the signals that set it, with the rules of a summary text.",
);

const reviewCheck = z.strictObject({
  answer: z.enum(['yes', 'partly', 'no']),
  reason: summaryText.describe('Why the model gave its answer, with the rules of a summary text.'),
});

export const itemReview = z
  .strictObject({
    model: summaryModel.describe('The model that wrote the review with the summary, as its API names it.'),
    generatedAt: dateTime,
    checks: z.strictObject({
      whenToUse: reviewCheck.describe('The text states clearly when to use the item.'),
      steps: reviewCheck.describe('The text gives steps or a procedure.'),
      examples: reviewCheck.describe('The text includes examples.'),
      limits: reviewCheck.describe('The text names its limits or risks.'),
      toolAccess: reviewCheck.describe('The item asks for no more tool access than its task needs.'),
    }),
  })
  .describe(
    "A checklist review of the item's text by the model of its summary, from the same answer; it changes no flag and no score, and reviews of different models are never compared.",
  );

export type ItemReview = z.infer<typeof itemReview>;
