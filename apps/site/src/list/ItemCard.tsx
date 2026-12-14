import { Trans, useLingui } from '@lingui/react/macro';
import { Anchor } from '@mantine/core';
import { createLink } from '@tanstack/react-router';
import type { Row } from '../data-types.ts';
import { AgentChips, GlanceFact, MakersMark, SafetyLine, ScoreBadge } from '../glance/GlanceValues.tsx';
import { fitLabels, kindLabels, sortLabels } from '../labels.ts';
import { ExternalLink } from '../layout/ExternalLink.tsx';
import { kindPaths } from '../vocabulary.ts';
import './catalog.ts';

const AnchorLink = createLink(Anchor);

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

/** The item's tags, each a link to its kind's list filtered by that tag. */
function CardTags({ row }: { row: Row }) {
  if (row.tags.length === 0) return null;
  return (
    <ul className="card-tags" role="list">
      {row.tags.map((tag) => (
        <li key={tag}>
          <AnchorLink to="/$kind/" params={{ kind: kindPaths[row.kind] }} search={{ tag }}>
            {tag}
          </AnchorLink>
        </li>
      ))}
    </ul>
  );
}

/** One item of the list with five facts; its name link covers the card (site.css), so a click anywhere on it opens the item. */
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
        {row.stars !== undefined && <GlanceFact label={i18n._(sortLabels.stars)}>{i18n.number(row.stars)}</GlanceFact>}
        {row.pushedAt !== undefined && (
          <GlanceFact label={i18n._(sortLabels.pushedAt)}>
            {i18n.date(row.pushedAt, { dateStyle: 'medium', timeZone: 'UTC' })}
          </GlanceFact>
        )}
        <GlanceFact label={i18n._(sortLabels.flagCount)}>
          <SafetyLine flagCount={row.flagCount} top={import.meta.env.FLAG_SUMMARIES[`${row.kind}/${row.id}`]} />
        </GlanceFact>
      </dl>
      <CardTags row={row} />
    </article>
  );
}
