import type { AuditFile } from '@directory/contracts';
import type { AuditRun, AuditSettings } from './audit-step.ts';
import { claudeAuditor } from './claude-auditor.ts';
import { claudeProcess } from './claude-process.ts';
import { systemClock } from './clock.ts';
import { readDataFolder, updateDataFolder } from './data-folder.ts';

// Four requests at once leave the subscription's usage cap room for its other work.
const concurrency = 4;

/** The audit step of a local run that asks for it: the local `claude` judges, four items at once. */
export async function auditSettings(asked: boolean, log: (line: string) => void): Promise<AuditSettings | undefined> {
  if (!asked) return undefined;
  return {
    auditor: claudeAuditor(await claudeProcess()),
    concurrency,
    now: () => new Date(systemClock.now()).toISOString(),
    log,
  };
}

/** Writes the audits into the folder as `<kind>/<id>.json` and removes the files of every other item. */
export async function writeAudits(folder: string, audits: ReadonlyMap<string, AuditFile>): Promise<void> {
  const files = new Map([...audits].map(([key, audit]) => [`${key}.json`, `${JSON.stringify(audit, null, 2)}\n`]));
  const removed = [...(await readDataFolder(folder)).keys()].filter((path) => !files.has(path));
  await updateDataFolder(folder, { files, removed, dated: new Set() });
}

export function auditLine({ asked, judged, unjudged, failed, reused, droppedReasons, stopped }: AuditRun): string {
  const end = stopped === undefined ? '' : `, stopped: ${stopped}`;
  return `audit: ${asked} asked, ${judged} judged, ${unjudged} unjudged, ${failed} failed, ${reused} reused, ${droppedReasons} reasons dropped${end}`;
}
