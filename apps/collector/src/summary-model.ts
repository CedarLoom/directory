import type { Clock } from './clock.ts';
import { claudeSummaryModel } from './claude-summary-model.ts';
import type { SummaryModel } from './item-summaries.ts';

interface SummaryModelOptions {
  model: string;
  env: Readonly<Record<string, string | undefined>>;
  fetch: typeof fetch;
  clock: Clock;
  log: (line: string) => void;
}

const prefix = 'claude-';
const keyVariable = 'ANTHROPIC_API_KEY';

/** The model id names no Claude model. */
export class UnknownSummaryModelError extends Error {
  override name = 'UnknownSummaryModelError';
}

/**
 * The summary provider of `model`: a `claude-` model asks the Claude API with `ANTHROPIC_API_KEY`. When that key is
 * missing or empty, logs why and returns undefined so the step stays off.
 */
export function summaryModelFor({ model, env, fetch, clock, log }: SummaryModelOptions): SummaryModel | undefined {
  if (!model.startsWith(prefix) || model.length === prefix.length) {
    throw new UnknownSummaryModelError('collect: SUMMARY_MODEL must name a claude- model');
  }
  const apiKey = (env[keyVariable] ?? '') || undefined;
  if (apiKey === undefined) {
    log(`summaries: off: ${keyVariable} is unset for ${model}`);
    return undefined;
  }
  return claudeSummaryModel({ apiKey, fetch, clock, log });
}
