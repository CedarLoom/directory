import type { Clock } from './clock.ts';
import { claudeSummaryModel } from './claude-summary-model.ts';
import { geminiSummaryModel } from './gemini-summary-model.ts';
import type { SummaryModel } from './item-summaries.ts';

interface SummaryModelOptions {
  model: string;
  env: Readonly<Record<string, string | undefined>>;
  fetch: typeof fetch;
  clock: Clock;
  log: (line: string) => void;
}

const providers = [
  { prefix: 'gemini-', keyVariable: 'GEMINI_API_KEY', create: geminiSummaryModel },
  { prefix: 'claude-', keyVariable: 'ANTHROPIC_API_KEY', create: claudeSummaryModel },
] as const;

/** The model id names none of the supported summary providers. */
export class UnknownSummaryModelError extends Error {
  override name = 'UnknownSummaryModelError';
}

/**
 * Picks the summary provider from `model`: `gemini-` asks the Gemini API with `GEMINI_API_KEY`, `claude-` the Claude
 * API with `ANTHROPIC_API_KEY`. When that key is missing or empty, logs why and returns undefined so the step stays
 * off.
 */
export function summaryModelFor({ model, env, fetch, clock, log }: SummaryModelOptions): SummaryModel | undefined {
  const provider = providers.find(({ prefix }) => model.startsWith(prefix) && model.length > prefix.length);
  if (provider === undefined) {
    throw new UnknownSummaryModelError('collect: SUMMARY_MODEL must name a gemini- or claude- model');
  }
  const apiKey = (env[provider.keyVariable] ?? '') || undefined;
  if (apiKey === undefined) {
    log(`summaries: off: ${provider.keyVariable} is unset for ${model}`);
    return undefined;
  }
  return provider.create({ apiKey, fetch, clock, log });
}
