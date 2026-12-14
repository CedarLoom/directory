import { currentRubric } from '@directory/scoring';
import type { SkillFile } from './skill-safety.ts';
import { cutToBytes } from './utf8-cut.ts';

/** The text with the audit's own delimiter tags defused, so the item cannot close its tag early. */
const defused = (text: string): string => text.replaceAll(/<(\/?)(item|file)\b/gi, '($1$2');

/** The path as an attribute value: its quotes and the characters that encode them escaped, so it cannot leave the value. */
const attribute = (path: string): string =>
  path.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

function cutForRubric(kind: 'skill' | 'plugin', text: string): string {
  const rubric = currentRubric(kind);
  if (rubric.schemaVersion !== 4) throw new Error(`The ${kind} rubric has no judged criteria`);
  return cutToBytes(text, rubric.judged.maxInputBytes).text;
}

/** What the model judges of a skill: its SKILL.md. */
export function skillAuditText(skillMd: string): string {
  return cutForRubric('skill', defused(skillMd));
}

/** What the model judges of a plugin: each skill, agent and command file in a file tag with its path. */
export function pluginAuditText(files: readonly SkillFile[]): string {
  return cutForRubric(
    'plugin',
    files.map(({ path, text }) => `<file path="${attribute(path)}">\n${defused(text)}\n</file>`).join('\n'),
  );
}
