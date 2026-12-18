import {
  type AuditFile,
  auditFile,
  type AuditRunFile,
  auditRunFile,
  contentHash,
  type ItemAudit,
} from '@directory/contracts';
import { currentRubric, judgesAlike } from '@directory/scoring';
import { byCodeUnits } from './code-unit-order.ts';
import type { ScoredRecord } from './records.ts';

const runPath = /^runs\/[^/]+\.json$/;

/**
 * The audits of `audits/` by `<kind>/<id>`, each JSON file parsed with its contract at the path its kind and id name;
 * another file, such as a license or a pass record under `runs/`, is no audit.
 */
export function parseAudits(files: ReadonlyMap<string, string>): Map<string, AuditFile> {
  return new Map(
    [...files]
      .filter(([path]) => path.endsWith('.json') && !path.startsWith('runs/'))
      .map(([path, text]) => {
        const audit = auditFile.parse(JSON.parse(text));
        const key = `${audit.kind}/${audit.id}`;
        if (path !== `${key}.json`) throw new Error(`audits/${path} holds another kind or id`);
        return [key, audit];
      }),
  );
}

/** The newest pass record under `audits/runs/*.json`, ordered by `startedAt`, or undefined when none exists. */
export function latestAuditRun(files: ReadonlyMap<string, string>): AuditRunFile | undefined {
  const runs = [...files]
    .filter(([path]) => runPath.test(path))
    .map(([path, text]) => ({ path, record: auditRunFile.parse(JSON.parse(text)) }))
    .toSorted(
      (first, second) =>
        Date.parse(first.record.startedAt) - Date.parse(second.record.startedAt) ||
        byCodeUnits(first.path, second.path),
    );
  return runs.at(-1)?.record;
}

/** The audit that judged the record's text under its current rubric's judged criteria and model, else undefined. */
export function currentAudit(
  { kind, id, auditText }: Pick<ScoredRecord, 'kind' | 'id' | 'auditText'>,
  audits: ReadonlyMap<string, AuditFile>,
): AuditFile | undefined {
  const audit = audits.get(`${kind}/${id}`);
  const rubric = currentRubric(kind);
  if (audit === undefined || !('judged' in rubric)) return undefined;
  const current =
    judgesAlike(rubric, audit.rubricVersion) &&
    audit.model === rubric.judged.model &&
    audit.inputHash === contentHash(auditText);
  return current ? audit : undefined;
}

/** The answers a record holds of an audit that has them. */
export function recordAudit(audit: AuditFile): ItemAudit | undefined {
  if (!('answers' in audit)) return undefined;
  const { model, rubricVersion, judgedAt, answers } = audit;
  return { model, rubricVersion, judgedAt, answers };
}
