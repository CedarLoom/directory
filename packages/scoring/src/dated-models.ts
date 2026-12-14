// Model generations their makers have retired: Claude up to 3.7, GPT-3.5 and GPT-4 without o or a point release,
// the GPT-3 completion models and Gemini 1.x. A changed list measures something else, so it needs a new rubric version.
const datedModel = new RegExp(
  [
    String.raw`\bclaude[- ]?(?:instant|v?[12](?:\.\d)?)(?!\.?\d)`,
    String.raw`\bclaude[- ]3(?:[-.][57])?(?!\.?\d)`,
    String.raw`\bgpt-?3\.5`,
    String.raw`\bgpt-?4(?!o|\.?\d)`,
    String.raw`\b(?:text|code)-(?:davinci|curie|babbage|ada)-00\d`,
    String.raw`\bgemini[- ]1(?:\.[05])?(?!\.?\d)`,
  ].join('|'),
  'i',
);

/** Whether the text names a model of a retired generation, such as Claude 3.5 Sonnet or GPT-4. */
export function namesDatedModel(text: string): boolean {
  return datedModel.test(text);
}
