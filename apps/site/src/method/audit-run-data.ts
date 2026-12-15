import type { AuditRunFile } from '../data-types.ts';

// An eager glob in the method chunk; empty before a data branch carries an audit pass record.
const [run] = Object.values(
  import.meta.glob<AuditRunFile>('/data/v1/audit-run.json', { eager: true, import: 'default' }),
);

/** The newest audit pass record, when the data folder holds one. */
export const latestAuditRun: AuditRunFile | undefined = run;
