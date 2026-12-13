import { Plural, Trans, useLingui } from '@lingui/react/macro';
import { Text } from '@mantine/core';
import { CircleAlert, Info, type LucideIcon, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import type { CodingAgent } from '../data-types.ts';
import type { FlagSeverity, TopSeverity } from '../flag-severity.ts';
import { scoreBandLabels, severityCountLabels } from '../labels.ts';
import { scoreBand } from '../score-band.ts';
import { agentNames } from '../vocabulary.ts';

/** A label and its value in a list of facts, `<dl>`. */
export function GlanceFact({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="glance-fact">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** The coding agents an item works in, one text chip each. */
export function AgentChips({ agents }: { agents: readonly CodingAgent[] }) {
  return (
    <ul className="agent-chips" role="list">
      {agents.map((agent) => (
        <li key={agent}>{agentNames[agent]}</li>
      ))}
    </ul>
  );
}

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

const severityIcons = {
  high: TriangleAlert,
  medium: CircleAlert,
  info: Info,
} satisfies Record<FlagSeverity | 'info', LucideIcon>;

/**
 * A safety flag severity, or info for an information label, marked by its icon and color; the words inside say it, so
 * the color is never the only sign.
 */
export function SeverityBadge({ severity, children }: { severity: FlagSeverity | 'info'; children: ReactNode }) {
  const Icon = severityIcons[severity];
  return (
    <span className="flag-severity" data-severity={severity}>
      <Icon aria-hidden size="1em" />
      {children}
    </span>
  );
}

/** The safety flags as a short line with the most serious severity; information labels are not counted, as they cost no points. */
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
