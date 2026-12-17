import { summaryText } from '@directory/contracts';
import type { z } from 'zod';
import { withSafeCharacters } from './safe-characters.ts';

const maxSummaryChars = 300;
const maxSummarySentences = 2;
const sentenceBreak = /(?<=[.!?]) (?=[A-Z])/;

// Only clean prose exceeding length or sentence count is trimmed; any character, dot, IP or claim failure stays dropped.
const lengthOrSentencesOnly = (error: z.ZodError): boolean =>
  error.issues.every(
    ({ code, message }) => code === 'too_big' || message === `more than ${maxSummarySentences} sentences`,
  );

/** Keeps the longest prefix of 1 to 2 complete sentences within the character cap, or undefined if none fits. */
function trimCleanSentences(text: string): string | undefined {
  const sentences = text.split(sentenceBreak);
  if (sentences.length <= 1) return undefined;
  for (let count = Math.min(maxSummarySentences, sentences.length); count >= 1; count -= 1) {
    const candidate = sentences.slice(0, count).join(' ');
    if (candidate.length <= maxSummaryChars && candidate !== text) return candidate;
  }
  return undefined;
}

/**
 * A model's summary or reason normalized and validated against `summaryText`, trimmed to its clean leading sentences
 * when only its length or sentence count fails; else the first validation's result.
 */
export function contractText(raw: string): ReturnType<typeof summaryText.safeParse> {
  const normalized = withSafeCharacters(raw);
  const parsed = summaryText.safeParse(normalized);
  if (parsed.success || !lengthOrSentencesOnly(parsed.error)) return parsed;
  const trimmed = trimCleanSentences(normalized);
  const retry = trimmed === undefined ? undefined : summaryText.safeParse(trimmed);
  return retry?.success === true ? retry : parsed;
}
