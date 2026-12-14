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

/**
 * After a run with the audit step, writes its audits into the folder as `<kind>/<id>.json`, removes the files of every
 * other item and logs what the step did.
 */
export async function saveAudits(
  folder: string,
  { audits, auditRun }: { audits: ReadonlyMap<string, AuditFile>; auditRun: AuditRun | undefined },
  log: (line: string) => void,
): Promise<void> {
  if (auditRun === undefined) return;
  const files = new Map([...audits].map(([key, audit]) => [`${key}.json`, `${JSON.stringify(audit, null, 2)}\n`]));
  const removed = [...(await readDataFolder(folder)).keys()].filter((path) => !files.has(path));
  await updateDataFolder(folder, { files, removed, dated: new Set() });
  const { asked, judged, unjudged, failed, reused, droppedReasons, retried, stopped } = auditRun;
  const end = stopped === undefined ? '' : `, stopped: ${stopped}`;
  log(
    `audit: ${asked} asked, ${judged} judged, ${unjudged} unjudged, ${failed} failed, ${reused} reused, ${retried} retried, ${droppedReasons} reasons dropped${end}`,
  );
}
