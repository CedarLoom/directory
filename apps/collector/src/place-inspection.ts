import { z } from 'zod';
import { pluginPath } from './component-locations.ts';
import { queryEach } from './github-graphql.ts';
import type { GitHubLocation } from './github-location.ts';
import type { HttpClient } from './http-client.ts';
import { jsonText } from './json-text.ts';
import { directory, expression, inspectLocations } from './repository-tree.ts';

const config = jsonText.pipe(z.object({ paths: z.array(z.unknown()) }));

// At 25 paths a query, one request per file at most, so one repository's file cannot spend the run's request cap.
const maxPaths = 25;

/**
 * The folders the `paths` of a skills.sh.json name, relative to its folder, each once and up to the cap. As the skills
 * CLI reads the file, an invalid file or entry names none, and an entry must start with `./` and stay below the folder.
 */
function skillsShPaths(text: string): string[] {
  const parsed = config.safeParse(text);
  if (!parsed.success) return [];
  const paths = parsed.data.paths.flatMap((value) =>
    typeof value === 'string' && value.startsWith('./') && !value.includes('\\') ? (pluginPath(value) ?? []) : [],
  );
  return [...new Set(paths.filter((path) => path !== ''))].slice(0, maxPaths);
}

const folderAnswer = z.object({ path: directory }).nullable();

/** Reads the layout of each location and then the folders its skills.sh.json names, 25 to a query. */
export async function inspectPlaces(client: HttpClient, locations: readonly GitHubLocation[]) {
  const inspections = await inspectLocations(client, locations);
  const targets = locations.flatMap((location, index) => {
    const inspection = inspections[index];
    if (typeof inspection !== 'object' || inspection.files.skillsSh === undefined) return [];
    return skillsShPaths(inspection.files.skillsSh).map((path) => ({ inspection, location, path }));
  });
  const answers = await queryEach(client, targets, {
    name: 'SkillsShFolders',
    variables: { owner: 'String!', name: 'String!', path: 'String!' },
    field: (variable) =>
      `repository(owner: ${variable('owner')}, name: ${variable('name')}) { path: object(expression: ${variable('path')}) { ...Dir } }`,
    values: ({ location, path }) => ({ owner: location.owner, name: location.repo, path: expression(location, path) }),
    fragments: 'fragment Dir on Tree { entries { name type } }',
    batchSize: maxPaths,
  });
  for (const [index, { inspection, path }] of targets.entries()) {
    const entries = folderAnswer.parse(answers[index])?.path?.entries;
    if (entries !== undefined) inspection.skillsShFolders = { ...inspection.skillsShFolders, [path]: entries };
  }
  return inspections;
}
