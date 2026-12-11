import { Trans, useLingui } from '@lingui/react/macro';
import { List, Text, Title } from '@mantine/core';
import type { ItemRecord } from '../data-types.ts';
import { instructionTypeLabels } from '../labels.ts';
import { ExternalLink } from '../layout/ExternalLink.tsx';
import './catalog.ts';

type Skill = Extract<ItemRecord, { kind: 'skill' }>;
type Line = NonNullable<Skill['instructions']>['lines'][number];

/** The line on GitHub at the commit the score rates; `plain=1` shows a Markdown file as text, so the anchor reaches the line. */
function lineUrl({ repository, path, commit }: NonNullable<Skill['copyFrom']>, line: Line): string {
  const file = path === '' ? line.path : `${path}/${line.path}`;
  return `https://github.com/${repository}/blob/${commit}/${file}?plain=1#L${line.line}`;
}

/** Each instruction by file, line and type, linked to its line where the rated commit is known; nothing without any. */
function InstructionLines({ lines, copyFrom }: { lines: readonly Line[]; copyFrom: Skill['copyFrom'] }) {
  const { i18n, t } = useLingui();
  if (lines.length === 0) return null;
  return (
    // The spacing keeps each link a 24 pixel touch target apart from the next.
    <List mt="xs" spacing="xs">
      {lines.map((line) => {
        const { path, line: number } = line;
        const type = i18n._(instructionTypeLabels[line.type]);
        const text = t({ id: 'item.instructionLine', message: `${path}, line ${number}: ${type}` });
        // Scripts whose names are no record path share the entry `scripts/`, which names no file to link.
        const linked = copyFrom !== undefined && !path.endsWith('/');
        return (
          <List.Item key={`${path}:${number}:${line.type}`}>
            {linked ? <ExternalLink href={lineUrl(copyFrom, line)}>{text}</ExternalLink> : text}
          </List.Item>
        );
      })}
    </List>
  );
}

/**
 * The lines of a skill that run a command, name a URL, write a file or request a tool, each linked to its line at the
 * rated commit; nothing for a record from before the collector listed them. The lines' text stays in the repository.
 */
export function Instructions({ record }: { record: Skill }) {
  const { i18n } = useLingui();
  if (record.instructions === undefined) return null;
  const { counts, lines } = record.instructions;
  const total = counts.command + counts.url + counts['file-write'] + counts['tool-request'];
  const [commands, urls, writes, tools] = [
    counts.command,
    counts.url,
    counts['file-write'],
    counts['tool-request'],
  ].map((count) => i18n.number(count));
  const listed = i18n.number(lines.length);
  const all = i18n.number(total);
  return (
    <section aria-labelledby="instructions-heading">
      <Title order={2} id="instructions-heading">
        <Trans id="item.instructionsHeading">Instructions</Trans>
      </Title>
      <Text size="sm" c="dimmed">
        <Trans id="item.instructionsNote">
          Lines of the SKILL.md and scripts that run a command, name a URL, write a file or request a tool, found by
          fixed patterns.
        </Trans>{' '}
        {record.copyFrom !== undefined && (
          <Trans id="item.instructionsLinks">Each links to its line at the rated commit, where you read it.</Trans>
        )}
      </Text>
      <Text mt="xs">
        <Trans id="item.instructionCounts">
          Commands: {commands}, URLs: {urls}, file writes: {writes}, tool requests: {tools}.
        </Trans>
        {lines.length < total && (
          <>
            {' '}
            <Trans id="item.instructionsFirst">
              The first {listed} of {all} are listed.
            </Trans>
          </>
        )}
      </Text>
      <InstructionLines lines={lines} copyFrom={record.copyFrom} />
    </section>
  );
}
