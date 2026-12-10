import { Trans, useLingui } from '@lingui/react/macro';
import { List, Text, Title } from '@mantine/core';
import type { HistoryFile, ItemRecord } from '../data-types.ts';
import { githubRepository } from '../github-repository.ts';
import { flagLabels } from '../labels.ts';
import { ExternalLink } from '../layout/ExternalLink.tsx';
import './catalog.ts';

type Rating = NonNullable<Extract<ItemRecord, { kind: 'skill' }>['sinceLastRating']>;

/** The last change of the score total when it fell under the same rubric, leaving out totals from measurement errors. */
function scoreDrop(history: HistoryFile | undefined) {
  const measured = history?.entries.filter((entry) => !('measurementError' in entry)) ?? [];
  const [before, after] = measured.slice(-2);
  return before !== undefined && after !== undefined && after.rubric === before.rubric && after.total < before.total
    ? { from: before.total, to: after.total, date: after.date }
    : undefined;
}

/** Each changed instruction file with its line counts, then each added line that raises a flag with its flags. */
function ChangedFiles({ files }: { files: NonNullable<Rating['files']> }) {
  const { i18n, t } = useLingui();
  return (
    <List mt="xs">
      {files.map(({ path, added, removed, flagged }) => (
        <List.Item key={path}>
          {t({ id: 'item.changedFile', message: `${path}: ${added} added, ${removed} removed` })}
          {flagged.map(({ line, flags }) => {
            const names = flags.map((flag) => i18n._(flagLabels[flag])).join(', ');
            return (
              <Text key={line} size="sm">
                {t({ id: 'item.flaggedLine', message: `Line ${line}: ${names}` })}
              </Text>
            );
          })}
        </List.Item>
      ))}
    </List>
  );
}

type Drop = NonNullable<ReturnType<typeof scoreDrop>>;

function ScoreDrop({ from, to, date }: Drop) {
  const { i18n } = useLingui();
  const [before, after, day] = [
    i18n.number(from),
    i18n.number(to),
    i18n.date(date, { dateStyle: 'medium', timeZone: 'UTC' }),
  ];
  return (
    <List.Item>
      <Trans id="item.scoreDropped">
        The score fell from {before} to {after} on {day}.
      </Trans>
    </List.Item>
  );
}

/** A new owner, authors new to the repository and a fall of the score, as a list; nothing without any. */
function Signals({
  ownerChanged,
  newAuthors,
  drop,
}: {
  ownerChanged: boolean;
  newAuthors?: number | undefined;
  drop: Drop | undefined;
}) {
  if (!ownerChanged && newAuthors === undefined && drop === undefined) return null;
  return (
    <List mt="xs">
      {ownerChanged && (
        <List.Item>
          <Trans id="item.ownerChanged">The repository changed owner.</Trans>
        </List.Item>
      )}
      {newAuthors !== undefined && (
        <List.Item>
          <Trans id="item.newAuthors">First-time authors who changed the instructions: {newAuthors}</Trans>
        </List.Item>
      )}
      {drop !== undefined && <ScoreDrop {...drop} />}
    </List>
  );
}

/** The earlier rated commit, with a link to GitHub's comparison of it with the rated one where both are known. */
function Compared({ record, commit }: { record: ItemRecord; commit: string }) {
  const repository = githubRepository(record.links.source);
  const rated = 'ratedCommit' in record ? record.ratedCommit : undefined;
  const earlier = commit.slice(0, 7);
  return (
    <Text size="sm" c="dimmed">
      <Trans id="item.ratingChangesNote">Compared with commit {earlier}.</Trans>{' '}
      {repository !== undefined && rated !== undefined && rated !== commit && (
        <ExternalLink href={`https://github.com/${repository.owner}/${repository.repo}/compare/${commit}..${rated}`}>
          <Trans id="item.ratingChangesCompare">Compare on GitHub</Trans>
        </ExternalLink>
      )}
    </Text>
  );
}

/**
 * What changed since the item's earlier rating: a new owner, authors new to the repository who changed its instruction
 * files, the changed files with the added lines that raise a flag, and a fall of the score; nothing without any.
 */
export function RatingChanges({ record, history }: { record: ItemRecord; history: HistoryFile | undefined }) {
  const rating = 'sinceLastRating' in record ? record.sinceLastRating : undefined;
  const drop = scoreDrop(history);
  if (rating === undefined && drop === undefined) return null;
  return (
    <section aria-labelledby="rating-changes-heading">
      <Title order={2} id="rating-changes-heading">
        <Trans id="item.ratingChangesHeading">Since the last rating</Trans>
      </Title>
      {rating !== undefined && <Compared record={record} commit={rating.commit} />}
      <Signals ownerChanged={rating?.ownerChanged === true} newAuthors={rating?.newAuthors} drop={drop} />
      {rating?.files !== undefined && <ChangedFiles files={rating.files} />}
    </section>
  );
}
