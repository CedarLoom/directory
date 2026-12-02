import { bodyLines, type Frontmatter, nameFields, readFrontmatter, textField, tokenEstimate } from './frontmatter.ts';
import { toolClasses, unrestrictedBash } from './tool-classes.ts';

/** The tools an agent's frontmatter declares. */
export function agentTools(frontmatter: Frontmatter) {
  const tools = frontmatter.fields.get('tools');
  return {
    // Without a `tools` value the agent inherits every tool of the session.
    toolsDeclared: tools !== undefined && tools !== '',
    toolClasses: toolClasses(tools),
    unrestrictedBash: unrestrictedBash(tools),
  };
}

/** The facts of an agent file; its name is read, its description and prompt are only counted. */
export function analyzeAgent(text: string) {
  const frontmatter = readFrontmatter(text);
  return {
    ...nameFields(frontmatter),
    descriptionLength: textField(frontmatter, 'description')?.length ?? 0,
    bodyLines: bodyLines(frontmatter),
    ...agentTools(frontmatter),
    // `inherit` is the same as no model.
    modelSet: !['inherit', undefined].includes(textField(frontmatter, 'model')),
    tokens: tokenEstimate(frontmatter),
  };
}
