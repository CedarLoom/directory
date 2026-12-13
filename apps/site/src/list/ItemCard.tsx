import { Trans, useLingui } from '@lingui/react/macro';
import { Anchor } from '@mantine/core';
import { createLink } from '@tanstack/react-router';
import type { Row } from '../data-types.ts';
import { AgentChips, GlanceFact, MakersMark, SafetyLine, ScoreBadge } from '../glance/GlanceValues.tsx';
import { fitLabels, flagLabels, kindLabels, licenseClassLabels, sortLabels } from '../labels.ts';
import { ExternalLink } from '../layout/ExternalLink.tsx';
import { kindPaths } from '../vocabulary.ts';
import './catalog.ts';

const AnchorLink = createLink(Anchor);

/** Public skills.sh install and momentum counts shown on skill cards when present; never part of the score. */
function SkillInstallFacts({ row }: { row: Row }) {
  const { i18n } = useLingui();
  if (row.kind !== 'skill') return null;
  return (
    <>
      {row.installs !== undefined && (
        <GlanceFact label={i18n._(sortLabels.installs)}>{i18n.number(row.installs)}</GlanceFact>
      )}
      {row.installs24h !== undefined && (
        <GlanceFact label={<Trans id="card.trending24h">Trending 24h</Trans>}>
          {i18n.number(row.installs24h)}
        </GlanceFact>
      )}
      {row.hotChange24h !== undefined && (
        <GlanceFact label={<Trans id="card.hot24h">Hot 24h</Trans>}>
          {i18n.number(row.hotChange24h, { signDisplay: 'always' })}
        </GlanceFact>
      )}
    </>
  );
}

/** The coding agents the item works in; nothing for a row that names none. */
function WorksIn({ row }: { row: Row }) {
  if (row.agents === undefined || row.agents.length === 0) return null;
  return (
    <GlanceFact label={<Trans id="card.worksIn">Works in</Trans>}>
      <AgentChips agents={row.agents} />
    </GlanceFact>
  );
}

/** The CedarLoom fit with its reason; a fit without a reason is not shown. */
function FitLine({ row }: { row: Row }) {
  const { i18n } = useLingui();
  if (row.fit === 'not-assessed' || row.fitReason === undefined) return null;
  return (
    <p className="card-fit">
      <strong>{i18n._(fitLabels[row.fit])}</strong> {row.fitReason}
    </p>
  );
}

/** The safety flags, and the information labels in a few words each, which cost no points. */
function FlagFacts({ row }: { row: Row }) {
  const { i18n } = useLingui();
  const key = `${row.kind}/${row.id}`;
  const labels = import.meta.env.ITEM_LABELS[key];
  return (
    <>
      <GlanceFact label={i18n._(sortLabels.flagCount)}>
        <SafetyLine flagCount={row.flagCount} top={import.meta.env.FLAG_SUMMARIES[key]} />
      </GlanceFact>
      {labels !== undefined && (
        <GlanceFact label={<Trans id="card.labels">Information</Trans>}>
          {labels.map((flag) => i18n._(flagLabels[flag])).join(' ')}
        </GlanceFact>
      )}
    </>
  );
}

/** One item of the list; its name link covers the card (site.css), so a click anywhere on it opens the item. */
export function ItemCard({ row }: { row: Row }) {
  const { i18n } = useLingui();
  const repository = row.owner === undefined || row.repo === undefined ? undefined : `${row.owner}/${row.repo}`;
  return (
    <article className="item-card">
      <h2 className="card-name">
        <AnchorLink to="/$kind/$id/" params={{ kind: kindPaths[row.kind], id: row.id }}>
          {row.name}
          <span className="card-cover" title={row.name} aria-hidden="true" />
        </AnchorLink>
      </h2>
      <p className="card-meta">
        <span>{i18n._(kindLabels[row.kind])}</span>
        {repository !== undefined && (
          <span className="card-aside">
            <ExternalLink href={`https://github.com/${repository}`}>{repository}</ExternalLink>
          </span>
        )}
      </p>
      {row.summary !== undefined && <p className="card-summary">{row.summary}</p>}
      <FitLine row={row} />
      {row.fromMakers === true && <MakersMark />}
      <dl className="card-facts">
        {row.score !== undefined && (
          <GlanceFact label={i18n._(sortLabels.score)}>
            <ScoreBadge score={row.score} />
          </GlanceFact>
        )}
        <WorksIn row={row} />
        <SkillInstallFacts row={row} />
        {row.stars !== undefined && <GlanceFact label={i18n._(sortLabels.stars)}>{i18n.number(row.stars)}</GlanceFact>}
        {row.pushedAt !== undefined && (
          <GlanceFact label={i18n._(sortLabels.pushedAt)}>
            {i18n.date(row.pushedAt, { dateStyle: 'medium', timeZone: 'UTC' })}
          </GlanceFact>
        )}
        <GlanceFact label={i18n._(sortLabels.licenseClass)}>{i18n._(licenseClassLabels[row.licenseClass])}</GlanceFact>
        <FlagFacts row={row} />
      </dl>
      {row.tags.length > 0 && (
        <ul className="card-tags" role="list">
          {row.tags.map((tag) => (
            <li key={tag}>{tag}</li>
          ))}
        </ul>
      )}
    </article>
  );
}
