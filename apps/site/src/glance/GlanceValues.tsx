import { Plural, Trans, useLingui } from '@lingui/react/macro';
import { Text } from '@mantine/core';
import { CircleAlert, CircleCheck, Info, type LucideIcon, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import type { FlagSeverity, TopSeverity } from '../flag-severity.ts';
import { scoreBandLabels, severityCountLabels } from '../labels.ts';
import { scoreBand } from '../score-band.ts';

/** The score with its band named in words, so the band color is never the only sign of it. */
export function ScoreBadge({ score }: { score: number | undefined }) {
  const { i18n } = useLingui();
  if (score === undefined) return <Trans id="glance.notScored">not scored</Trans>;
  const band = scoreBand(score);
  return (
    <span className="score-badge" data-band={band}>
      <span className="score-badge-number">{i18n.number(score, { maximumFractionDigits: 1 })}</span>
      <span>{i18n._(scoreBandLabels[band])}</span>
    </span>
  );
}

export function LastPush({ pushedAt }: { pushedAt: string | undefined }) {
  const { i18n } = useLingui();
  if (pushedAt === undefined) return <Trans id="list.notKnown">not known</Trans>;
  return i18n.date(pushedAt, { dateStyle: 'medium', timeZone: 'UTC' });
}

export function OfficialListing({ listed }: { listed: boolean }) {
  return listed ? <Trans id="list.listed">listed</Trans> : <Trans id="list.notListed">not listed</Trans>;
}

const severityIcons = {
  high: TriangleAlert,
  medium: CircleAlert,
  info: Info,
  positive: CircleCheck,
} satisfies Record<FlagSeverity, LucideIcon>;

/** A flag severity marked by its icon and color; the words inside say it, so the color is never the only sign. */
export function SeverityBadge({ severity, children }: { severity: FlagSeverity; children: ReactNode }) {
  const Icon = severityIcons[severity];
  return (
    <span className="flag-severity" data-severity={severity}>
      <Icon aria-hidden size="1em" />
      {children}
    </span>
  );
}

/** The safety flags as a short line with the most serious severity; the official listing is not counted, as it adds points. */
export function SafetyLine({ flagCount, top }: { flagCount: number; top: TopSeverity | undefined }) {
  const { i18n } = useLingui();
  const count = <Plural id="glance.flags" value={flagCount} _0="No flags" one="# flag" other="# flags" />;
  if (top === undefined) return count;
  return (
    <span className="safety-line">
      {count}
      <SeverityBadge severity={top.severity}>
        {i18n._({ ...severityCountLabels[top.severity], values: { count: top.count } })}
      </SeverityBadge>
    </span>
  );
}

/** The mark of an item from a repository of the makers, which the Directory lists whatever its rank. */
export function MakersMark() {
  return (
    <Text component="span" size="sm" fw={600}>
      <Trans id="glance.fromMakers">From the makers of this Directory</Trans>
    </Text>
  );
}
