import { type AuditFile, auditFile, contentHash, type ItemAudit } from '@directory/contracts';
import { currentRubric, judgesAlike } from '@directory/scoring';
import type { ItemRecord } from './records.ts';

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

/** The audit that judged the record's text under its current rubric's judged criteria and model, else undefined. */
export function currentAudit(
  { kind, id, auditText }: Pick<ItemRecord, 'kind' | 'id' | 'auditText'>,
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
