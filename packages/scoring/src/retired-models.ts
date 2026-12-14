import { retiredModels } from '@directory/contracts';

const escaped = (id: string) => id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Also a model family, as in "gpt-5 and later", or a name in code, as in `const [o1, o3] = pair`.
const familyNames = new Set(['gpt-4', 'gpt-5', 'o1', 'o3']);
// An exact, lowercase id: `gpt-4-turbo` names no `gpt-4-turbo-x` or `gpt-4-turbo.1`, and a sentence may end after it.
const retired = new RegExp(
  String.raw`(?<![\w.-])(?:${retiredModels
    .flatMap(({ ids }) => ids)
    .filter((id) => !familyNames.has(id))
    .map(escaped)
    .join('|')})(?![\w-]|\.\w)`,
);

/** Whether the text names a model id its provider no longer serves, which raises the `retired-model` flag. */
export function namesRetiredModel(text: string): boolean {
  return retired.test(text);
}
