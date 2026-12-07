import { useLingui } from '@lingui/react/macro';
import { Anchor } from '@mantine/core';
import { createLink } from '@tanstack/react-router';
import type { Row } from '../data-types.ts';
import { GlanceFact, MakersMark, SafetyLine, ScoreBadge } from '../glance/GlanceValues.tsx';
import { kindLabels, licenseClassLabels, sortLabels } from '../labels.ts';
import { ExternalLink } from '../layout/ExternalLink.tsx';
import { kindPaths } from '../vocabulary.ts';

const AnchorLink = createLink(Anchor);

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
      {row.fromMakers === true && <MakersMark />}
      <dl className="card-facts">
        {row.score !== undefined && (
          <GlanceFact label={i18n._(sortLabels.score)}>
            <ScoreBadge score={row.score} />
          </GlanceFact>
        )}
        {row.stars !== undefined && <GlanceFact label={i18n._(sortLabels.stars)}>{i18n.number(row.stars)}</GlanceFact>}
        {row.pushedAt !== undefined && (
          <GlanceFact label={i18n._(sortLabels.pushedAt)}>
            {i18n.date(row.pushedAt, { dateStyle: 'medium', timeZone: 'UTC' })}
          </GlanceFact>
        )}
        <GlanceFact label={i18n._(sortLabels.licenseClass)}>{i18n._(licenseClassLabels[row.licenseClass])}</GlanceFact>
        <GlanceFact label={i18n._(sortLabels.flagCount)}>
          <SafetyLine flagCount={row.flagCount} top={import.meta.env.FLAG_SUMMARIES[`${row.kind}/${row.id}`]} />
        </GlanceFact>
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
