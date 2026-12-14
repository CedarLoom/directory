import { describe, expect, it } from 'vitest';
import { namesDatedModel } from './dated-models.ts';

describe('namesDatedModel', () => {
  it.each([
    'Use claude-3-5-sonnet-20241022 for this.',
    'Claude 3 Opus handles long files.',
    'Tested with Claude 2.1.',
    'claude-instant-1.2',
    'Works with GPT-4 and GPT-4 Turbo.',
    'gpt-3.5-turbo',
    'Built for GPT-4.',
    'text-davinci-003',
    'Gemini 1.5 Pro',
  ])('finds %s', (text) => expect(namesDatedModel(text)).toBe(true));

  it.each([
    'Use claude-sonnet-4-5 or claude-opus-5-5.',
    'Works with GPT-4o and gpt-4.1.',
    'Gemini 2.5 Flash',
    'Claude Code runs the skill.',
    'Claude 30 times',
    'Ask Claude 3 times before you continue.',
    'Run Claude 2 agents in parallel.',
  ])('leaves %s', (text) => expect(namesDatedModel(text)).toBe(false));
});
