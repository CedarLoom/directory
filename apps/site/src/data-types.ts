import type {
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
type V4Row = Extract<IndexFile, { schemaVersion: 4 }>['items'][number];
// A row of an index before schemaVersion 4 has no `agents`.
type Agents = Partial<Pick<Extract<V4Row, { kind: 'plugin' }>, 'agents'>>;
type SkillRow = Extract<V3Row, { kind: 'skill' }> & Agents;
type BaseRow = Omit<Exclude<V3Row, { kind: 'skill' | 'mcp-server' }>, 'kind'> & Agents;
export type Row = SkillRow | (BaseRow & { kind: 'plugin' });
export type SkillInstalls = Pick<SkillRow, 'installs' | 'installs24h' | 'hotChange24h' | 'hotRank'>;
export type ItemRecord = Extract<AnyRecord, { kind: Kind }>;
export type Rubric = AnyRubric & { kind: Kind };
export type LicenseClass = Row['licenseClass'];
export type CodingAgent = NonNullable<Row['agents']>[number];
export type MetaFile = z.infer<typeof metaFile>;
export type Flag = ItemRecord['flags'][number];
export type RecentCommits = NonNullable<ItemRecord['maintenance']>['recentCommits'];
export type Pin = Extract<ItemRecord, { kind: 'plugin' }>['pin'];
export type ToolClass = Extract<ItemRecord, { kind: 'skill' }>['allowedTools'][number];
export type InstructionType = NonNullable<
  Extract<ItemRecord, { kind: 'skill' }>['instructions']
>['lines'][number]['type'];
export type { HistoryFile, PopularityFile };

/** Maintenance as the list filters it: a push in the 90 days before the run date counts as active. */
export type Maintenance = 'active' | 'inactive' | 'archived' | 'unknown';

/** Whether an item runs code: `unknown` where the collector does not read the components that can hold it. */
export type CodeUse = 'runs-code' | 'no-code-found' | 'unknown';
