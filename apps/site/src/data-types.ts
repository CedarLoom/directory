import type {
  AuditRunFile,
  HistoryFile,
  ItemRecord as AnyRecord,
  indexFile,
  metaFile,
  PopularityFile,
  Rubric as AnyRubric,
} from '@directory/contracts';
import type { z } from 'zod';

// Types only: the build validates the data files, so the bundle ships no schema code.

export type Kind = 'skill' | 'plugin';
export type IndexFile = z.infer<typeof indexFile>;
type V3Row = Extract<IndexFile, { schemaVersion: 3 }>['items'][number];
type V5Row = Extract<IndexFile, { schemaVersion: 5 }>['items'][number];
// A row of an index before schemaVersion 4 has no `agents`, and one before 5 no `category`.
type Later = Partial<Pick<Extract<V5Row, { kind: 'plugin' }>, 'agents' | 'category'>>;
type SkillRow = Extract<V3Row, { kind: 'skill' }> & Later;
type BaseRow = Omit<Exclude<V3Row, { kind: 'skill' | 'mcp-server' }>, 'kind'> & Later;
export type Row = SkillRow | (BaseRow & { kind: 'plugin' });
export type SkillInstalls = Pick<SkillRow, 'installs' | 'installs24h' | 'hotChange24h' | 'hotRank'>;
export type ItemRecord = Extract<AnyRecord, { kind: Kind }>;
export type Rubric = AnyRubric & { kind: Kind };
export type LicenseClass = Row['licenseClass'];
export type CodingAgent = NonNullable<Row['agents']>[number];
export type Category = NonNullable<Row['category']>;
export type MetaFile = z.infer<typeof metaFile>;
export type Flag = ItemRecord['flags'][number];
export type RecentCommits = NonNullable<ItemRecord['maintenance']>['recentCommits'];
export type Pin = Extract<ItemRecord, { kind: 'plugin' }>['pin'];
export type ToolClass = Extract<ItemRecord, { kind: 'skill' }>['allowedTools'][number];
export type InstructionType = NonNullable<
  Extract<ItemRecord, { kind: 'skill' }>['instructions']
>['lines'][number]['type'];
export type { AuditRunFile, HistoryFile, PopularityFile };

/** Maintenance as the list filters it: a push in the 90 days before the run date counts as active. */
export type Maintenance = 'active' | 'inactive' | 'archived' | 'unknown';

/** Whether an item runs code: `unknown` where the collector does not read the components that can hold it. */
export type CodeUse = 'runs-code' | 'no-code-found' | 'unknown';
