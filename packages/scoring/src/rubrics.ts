import { contentHash, type Rubric, rubricFile } from '@directory/contracts';
import { z } from 'zod';
import agent from '../../../rubrics/agent/1.0.0.json' with { type: 'json' };
import agent110 from '../../../rubrics/agent/1.1.0.json' with { type: 'json' };
import agent200 from '../../../rubrics/agent/2.0.0.json' with { type: 'json' };
import hook from '../../../rubrics/hook/1.0.0.json' with { type: 'json' };
import hook110 from '../../../rubrics/hook/1.1.0.json' with { type: 'json' };
import hook200 from '../../../rubrics/hook/2.0.0.json' with { type: 'json' };
import lockFile from '../../../rubrics/lock.json' with { type: 'json' };
import marketplace from '../../../rubrics/marketplace/1.0.0.json' with { type: 'json' };
import marketplace110 from '../../../rubrics/marketplace/1.1.0.json' with { type: 'json' };
import mcpServer from '../../../rubrics/mcp-server/1.0.0.json' with { type: 'json' };
import mcpServer200 from '../../../rubrics/mcp-server/2.0.0.json' with { type: 'json' };
import mcpServer300 from '../../../rubrics/mcp-server/3.0.0.json' with { type: 'json' };
import outputStyle from '../../../rubrics/output-style/1.0.0.json' with { type: 'json' };
import outputStyle110 from '../../../rubrics/output-style/1.1.0.json' with { type: 'json' };
import plugin from '../../../rubrics/plugin/1.0.0.json' with { type: 'json' };
import plugin110 from '../../../rubrics/plugin/1.1.0.json' with { type: 'json' };
import plugin120 from '../../../rubrics/plugin/1.2.0.json' with { type: 'json' };
import plugin130 from '../../../rubrics/plugin/1.3.0.json' with { type: 'json' };
import plugin140 from '../../../rubrics/plugin/1.4.0.json' with { type: 'json' };
import plugin200 from '../../../rubrics/plugin/2.0.0.json' with { type: 'json' };
import plugin300 from '../../../rubrics/plugin/3.0.0.json' with { type: 'json' };
import plugin310 from '../../../rubrics/plugin/3.1.0.json' with { type: 'json' };
import plugin320 from '../../../rubrics/plugin/3.2.0.json' with { type: 'json' };
import plugin330 from '../../../rubrics/plugin/3.3.0.json' with { type: 'json' };
import plugin400 from '../../../rubrics/plugin/4.0.0.json' with { type: 'json' };
import plugin410 from '../../../rubrics/plugin/4.1.0.json' with { type: 'json' };
import plugin500 from '../../../rubrics/plugin/5.0.0.json' with { type: 'json' };
import plugin510 from '../../../rubrics/plugin/5.1.0.json' with { type: 'json' };
import plugin520 from '../../../rubrics/plugin/5.2.0.json' with { type: 'json' };
import plugin530 from '../../../rubrics/plugin/5.3.0.json' with { type: 'json' };
import plugin540 from '../../../rubrics/plugin/5.4.0.json' with { type: 'json' };
import skill from '../../../rubrics/skill/1.0.0.json' with { type: 'json' };
import skill110 from '../../../rubrics/skill/1.1.0.json' with { type: 'json' };
import skill200 from '../../../rubrics/skill/2.0.0.json' with { type: 'json' };
import skill210 from '../../../rubrics/skill/2.1.0.json' with { type: 'json' };
import skill220 from '../../../rubrics/skill/2.2.0.json' with { type: 'json' };
import skill230 from '../../../rubrics/skill/2.3.0.json' with { type: 'json' };
import skill300 from '../../../rubrics/skill/3.0.0.json' with { type: 'json' };
import skill310 from '../../../rubrics/skill/3.1.0.json' with { type: 'json' };
import skill320 from '../../../rubrics/skill/3.2.0.json' with { type: 'json' };
import skill330 from '../../../rubrics/skill/3.3.0.json' with { type: 'json' };
import skill340 from '../../../rubrics/skill/3.4.0.json' with { type: 'json' };
import skill400 from '../../../rubrics/skill/4.0.0.json' with { type: 'json' };
import skill410 from '../../../rubrics/skill/4.1.0.json' with { type: 'json' };
import skill500 from '../../../rubrics/skill/5.0.0.json' with { type: 'json' };
import skill510 from '../../../rubrics/skill/5.1.0.json' with { type: 'json' };
import skill520 from '../../../rubrics/skill/5.2.0.json' with { type: 'json' };
import skill530 from '../../../rubrics/skill/5.3.0.json' with { type: 'json' };
import skill540 from '../../../rubrics/skill/5.4.0.json' with { type: 'json' };

/** `rubrics/lock.json`: the content hash of each released rubric file by its path under `rubrics/`. */
const lock = z.record(z.string(), z.string().regex(/^[0-9a-f]{64}$/));

/** Parses released rubric files by path and refuses one that is missing from the lock or differs from its hash. */
export function lockedRubrics(files: Readonly<Record<string, unknown>>, lockValue: unknown): Rubric[] {
  const hashes = lock.parse(lockValue);
  for (const path of Object.keys(hashes))
    if (!Object.hasOwn(files, path)) throw new Error(`rubrics/${path} is in the lock but not released`);
  return Object.entries(files).map(([path, value]) => {
    const rubric = rubricFile.parse(value);
    if (path !== `${rubric.kind}/${rubric.version}.json`)
      throw new Error(`rubrics/${path} holds another kind or version`);
    const expected = hashes[path];
    if (expected === undefined) throw new Error(`rubrics/${path} is not in the lock`);
    // A released rubric never changes: a changed weight, threshold or measurement is a new version.
    if (contentHash(rubric) !== expected) throw new Error(`rubrics/${path} differs from its released version`);
    return rubric;
  });
}

const released = lockedRubrics(
  {
    'agent/1.0.0.json': agent,
    'agent/1.1.0.json': agent110,
    'agent/2.0.0.json': agent200,
    'hook/1.0.0.json': hook,
    'hook/1.1.0.json': hook110,
    'hook/2.0.0.json': hook200,
    'marketplace/1.0.0.json': marketplace,
    'marketplace/1.1.0.json': marketplace110,
    'mcp-server/1.0.0.json': mcpServer,
    'mcp-server/2.0.0.json': mcpServer200,
    'mcp-server/3.0.0.json': mcpServer300,
    'output-style/1.0.0.json': outputStyle,
    'output-style/1.1.0.json': outputStyle110,
    'plugin/1.0.0.json': plugin,
    'plugin/1.1.0.json': plugin110,
    'plugin/1.2.0.json': plugin120,
    'plugin/1.3.0.json': plugin130,
    'plugin/1.4.0.json': plugin140,
    'plugin/2.0.0.json': plugin200,
    'plugin/3.0.0.json': plugin300,
    'plugin/3.1.0.json': plugin310,
    'plugin/3.2.0.json': plugin320,
    'plugin/3.3.0.json': plugin330,
    'plugin/4.0.0.json': plugin400,
    'plugin/4.1.0.json': plugin410,
    'plugin/5.0.0.json': plugin500,
    'plugin/5.1.0.json': plugin510,
    'plugin/5.2.0.json': plugin520,
    'plugin/5.3.0.json': plugin530,
    'plugin/5.4.0.json': plugin540,
    'skill/1.0.0.json': skill,
    'skill/1.1.0.json': skill110,
    'skill/2.0.0.json': skill200,
    'skill/2.1.0.json': skill210,
    'skill/2.2.0.json': skill220,
    'skill/2.3.0.json': skill230,
    'skill/3.0.0.json': skill300,
    'skill/3.1.0.json': skill310,
    'skill/3.2.0.json': skill320,
    'skill/3.3.0.json': skill330,
    'skill/3.4.0.json': skill340,
    'skill/4.0.0.json': skill400,
    'skill/4.1.0.json': skill410,
    'skill/5.0.0.json': skill500,
    'skill/5.1.0.json': skill510,
    'skill/5.2.0.json': skill520,
    'skill/5.3.0.json': skill530,
    'skill/5.4.0.json': skill540,
  },
  lockFile,
);

function versionParts(version: string): number[] {
  return version.split('.').map(Number);
}

function byVersion(first: Rubric, second: Rubric): number {
  const [a, b] = [versionParts(first.version), versionParts(second.version)];
  return a.map((part, index) => part - (b[index] ?? 0)).find((difference) => difference !== 0) ?? 0;
}

/** The highest released rubric version of a kind, which scores every item of that kind in a run. */
export function currentRubric(kind: Rubric['kind']): Rubric {
  const latest = released
    .filter((rubric) => rubric.kind === kind)
    .toSorted(byVersion)
    .at(-1);
  if (latest === undefined) throw new Error(`No released rubric for ${kind}`);
  return latest;
}

/**
 * Whether an audit under the rubric `version` answered the judged criteria of `rubric`: that version, or a released one
 * of its kind with the same model, instructions and criteria, so a version that changes only checked signals keeps it.
 */
export function judgesAlike(rubric: Rubric, version: string): boolean {
  if (!('judged' in rubric)) return false;
  const judgedBy = released.find((other) => other.kind === rubric.kind && other.version === version);
  return judgedBy !== undefined && 'judged' in judgedBy && contentHash(judgedBy.judged) === contentHash(rubric.judged);
}
