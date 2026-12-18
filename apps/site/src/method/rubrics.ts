import type { Rubric, ScoredKind } from '../data-types.ts';
import { runMeta } from '../meta-data.ts';
import { scoredKinds } from '../vocabulary.ts';

// A lazy glob: Vite emits one chunk per rubric version, so the method page loads only the versions that scored the data.
const files = import.meta.glob<Rubric>('../../../../rubrics/{skill,plugin}/*.json', { import: 'default' });

/** One released rubric; the data naming a version that is not released is an error. */
export function loadRubric(kind: ScoredKind, version: string): Promise<Rubric> {
  const load = files[`../../../../rubrics/${kind}/${version}.json`];
  if (load === undefined) throw new Error(`The data names ${kind} rubric ${version}, which is not released`);
  return load();
}

/** The rubric of each kind that scored the data. */
export function loadRubrics(): Promise<Rubric[]> {
  return Promise.all(scoredKinds.map((kind) => loadRubric(kind, runMeta.rubricVersions[kind])));
}
