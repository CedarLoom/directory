import Anthropic from '@anthropic-ai/sdk';
import type { SummaryModel } from './item-summaries.ts';

// A summary answer is short; a request that hangs longer than this fails, after the SDK's own two retries.
const requestTimeoutMs = 60_000;

/** The summary model as a request to the Claude Messages API under the given API key. */
export function messagesSummaryModel(apiKey: string): SummaryModel {
  const client = new Anthropic({ apiKey, timeout: requestTimeoutMs });
  return async ({ model, system, prompt, maxTokens }) => {
    const message = await client.messages.create({
      model,
      max_tokens: maxTokens,
      system,
      messages: [{ role: 'user', content: prompt }],
    });
    const text = message.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('');
    return { stopReason: message.stop_reason, text };
  };
}
