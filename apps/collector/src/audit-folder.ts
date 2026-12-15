import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import Anthropic from '@anthropic-ai/sdk';
import type { AuditFile } from '@directory/contracts';
import { auditRunPath, auditRunRecord } from './audit-run-record.ts';
import type { AuditRun, AuditSettings } from './audit-step.ts';
import { claudeProcess } from './claude-process.ts';
import { systemClock } from './clock.ts';
import { readDataFolder, updateDataFolder } from './data-folder.ts';
import { anthropicBatchAuditor } from './providers/auditor/anthropic-batch.ts';
import { claudeCliAuditor } from './providers/auditor/claude-cli.ts';
import type { Auditor } from './providers/auditor/contract.ts';

export const auditProviders = ['anthropic-batch', 'claude-cli'] as const;
export type AuditProvider = (typeof auditProviders)[number];

// Four requests at once leave the subscription's usage cap room for its other work.
const concurrency = 4;

// Most batches end within an hour, so a status read a minute keeps the wait short at few requests.
const pollMs = 60_000;

async function auditorOf(provider: AuditProvider, log: (line: string) => void): Promise<Auditor> {
  if (provider === 'claude-cli') return claudeCliAuditor(await claudeProcess(), { concurrency, log });
  return anthropicBatchAuditor({
    batches: new Anthropic().messages.batches,
    stateFile: join(tmpdir(), 'directory-audit-batches.json'),
    wait: () => setTimeout(pollMs),
    log,
  });
}

/**
 * The audit step of a local run that asks for it: the Message Batches API judges every item in one batch, or the local
 * `claude` four items at once.
 */
export async function auditSettings(
  provider: AuditProvider | undefined,
  log: (line: string) => void,
): Promise<AuditSettings | undefined> {
  if (provider === undefined) return undefined;
  return { auditor: await auditorOf(provider, log), now: () => new Date(systemClock.now()).toISOString(), log };
}

// The records of earlier passes, which stay.
const runsFolder = 'runs/';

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
  const { usage } = auditRun;
  const record = usage === undefined ? undefined : auditRunRecord({ ...auditRun, usage });
  if (record !== undefined) files.set(auditRunPath(record), `${JSON.stringify(record, null, 2)}\n`);
  const removed = [...(await readDataFolder(folder)).keys()].filter(
    (path) => !files.has(path) && !path.startsWith(runsFolder),
  );
  await updateDataFolder(folder, { files, removed, dated: new Set() });
  const { asked, judged, unjudged, failed, reused, droppedReasons, retried, stopped } = auditRun;
  const cost = record === undefined ? '' : `, ${record.costUsd} USD (${record.standardCostUsd} USD at standard prices)`;
  const end = `${cost}${stopped === undefined ? '' : `, stopped: ${stopped}`}`;
  log(
    `audit: ${asked} asked, ${judged} judged, ${unjudged} unjudged, ${failed} failed, ${reused} reused, ${retried} retried, ${droppedReasons} reasons dropped${end}`,
  );
}
