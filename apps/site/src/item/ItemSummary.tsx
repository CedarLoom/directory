import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';
import type { ItemRecord, Rubric } from '../data-types.ts';
import { topSeverity } from '../flag-severity.ts';
import { LastPush, OfficialListing, SafetyLine, ScoreBadge } from '../glance/GlanceValues.tsx';
import { columnLabels, kindLabels, licenseClassLabels } from '../labels.ts';
import { countedFlags, summaryFacts } from './summary-facts.ts';

function Fact({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="glance-fact">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** The facts the list shows for the item, read from its record the way the collector writes its list row. */
export function ItemSummary({ record, rubric }: { record: ItemRecord; rubric: Rubric | undefined }) {
  const { i18n } = useLingui();
  const { licenseClass, listedOfficial, flagCount } = summaryFacts(record);
  return (
    <dl className="glance">
      <Fact label={i18n._(columnLabels.score)}>
        <ScoreBadge score={record.score?.total} />
      </Fact>
      <Fact label={i18n._(columnLabels.kind)}>{i18n._(kindLabels[record.kind])}</Fact>
      <Fact label={i18n._(columnLabels.licenseClass)}>{i18n._(licenseClassLabels[licenseClass])}</Fact>
      <Fact label={i18n._(columnLabels.pushedAt)}>
        <LastPush pushedAt={record.maintenance?.pushedAt} />
      </Fact>
      <Fact label={i18n._(columnLabels.listedOfficial)}>
        <OfficialListing listed={listedOfficial} />
      </Fact>
      <Fact label={i18n._(columnLabels.flagCount)}>
        <SafetyLine flagCount={flagCount} top={topSeverity(countedFlags(record.flags), rubric)} />
      </Fact>
    </dl>
  );
}
