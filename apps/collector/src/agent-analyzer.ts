import type { Frontmatter } from '@directory/scoring';
import { toolClasses } from './tool-classes.ts';

/** The tools an agent's frontmatter declares. */
export function agentTools(frontmatter: Frontmatter) {
  const tools = frontmatter.fields.get('tools');
  return {
    // Without a `tools` value the agent inherits every tool of the session.
    toolsDeclared: tools !== undefined && tools !== '',
    toolClasses: toolClasses(tools),
  };
}
