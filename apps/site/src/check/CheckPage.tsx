import { Trans, useLingui } from '@lingui/react/macro';
import { Anchor, Stack, Table, Text, Textarea, Title } from '@mantine/core';
import { pluginFileSignals, skillFileSignals } from '@directory/scoring/file-signals';
import { type Score, signalParts } from '@directory/scoring/score';
import { useState } from 'react';
import type { Rubric } from '../data-types.ts';
import { signalName } from '../labels.ts';
import { ClosedGate, PointsCell, PointsTable } from '../points/PointsTable.tsx';
import { ToggleButtons } from '../layout/ToggleButtons.tsx';
import './catalog.ts';

type FileKind = 'skill' | 'plugin';
type Signals = Readonly<Record<string, number | boolean>>;

const fileNames: Readonly<Record<FileKind, string>> = { skill: 'SKILL.md', plugin: 'plugin.json' };

/** The manifest of a plugin.json text, or undefined for a text that is no JSON object. */
function manifestOf(text: string): Readonly<Record<string, unknown>> | undefined {
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === 'object' && value !== null && !Array.isArray(value) ? { ...value } : undefined;
  } catch (error) {
    if (error instanceof SyntaxError) return undefined;
    throw error;
  }
}

/** The signals the pasted file decides on its own; a skill's folder and a marketplace entry's name are not known here. */
function fileSignals(kind: FileKind, text: string): Signals | undefined {
  if (kind === 'skill') return skillFileSignals(text, undefined);
  const manifest = manifestOf(text);
  return manifest === undefined ? undefined : pluginFileSignals(manifest, undefined);
}

function PartRow({ kind, part, value }: { kind: FileKind; part: Score['parts'][number]; value: number | boolean }) {
  const { i18n } = useLingui();
  const measured = typeof value === 'number' ? i18n.number(value) : undefined;
  return (
    <Table.Tr>
      <Table.Th scope="row">
        <Anchor href={`${import.meta.env.BASE_URL}method/#signal-${kind}-${part.signal}`} underline="always">
          {signalName(i18n, part.signal)}
        </Anchor>
      </Table.Th>
      <Table.Td>
        {measured ?? (value ? <Trans id="item.yes">yes</Trans> : <Trans id="item.no">no</Trans>)}
        {part.closedGate !== undefined && <ClosedGate gate={part.closedGate} />}
      </Table.Td>
      <PointsCell part={part} />
    </Table.Tr>
  );
}

function Results({ rubric, signals }: { rubric: Rubric & { kind: FileKind }; signals: Signals }) {
  const { i18n } = useLingui();
  const { kind } = rubric;
  const version = rubric.version;
  const unchecked = rubric.signals
    .filter(({ id }) => !Object.hasOwn(signals, id))
    .map(({ id }) => signalName(i18n, id))
    .join(', ');
  return (
    <section aria-labelledby="check-results-heading">
      <Title order={2} id="check-results-heading">
        <Trans id="check.resultsHeading">Points from this file, rubric {version}</Trans>
      </Title>
      <PointsTable>
        {signalParts(rubric, signals).map((part) => (
          <PartRow key={part.signal} kind={kind} part={part} value={signals[part.signal] ?? 0} />
        ))}
      </PointsTable>
      {kind === 'skill' && (
        <Text>
          <Trans id="check.folderName">
            A skill's name must also match the name of its folder, which this page cannot see.
          </Trans>
        </Text>
      )}
      <Text>
        <Trans id="check.unchecked">
          Not checked here: {unchecked}. These signals read the repository, such as its stars, pushes, license file and
          scripts, or are not part of this check, such as the safety flags.
        </Trans>
      </Text>
    </section>
  );
}

const isFileRubric =
  (kind: FileKind) =>
  (rubric: Rubric): rubric is Rubric & { kind: FileKind } =>
    rubric.kind === kind;

/**
 * Shows the points a pasted SKILL.md or plugin.json earns on its own with the rubric of its kind that scored the data;
 * the text stays in the browser.
 */
export function CheckPage({ rubrics }: { rubrics: readonly Rubric[] }) {
  const { t } = useLingui();
  const [kind, setKind] = useState<FileKind>('skill');
  const [text, setText] = useState('');
  const fileName = fileNames[kind];
  const signals = text.trim() === '' ? undefined : fileSignals(kind, text);
  const rubric = rubrics.find(isFileRubric(kind));
  if (rubric === undefined) throw new Error(`No ${kind} rubric scored the data`);
  return (
    <Stack gap="lg">
      <Title order={1}>
        <Trans id="check.heading">Check a file</Trans>
      </Title>
      <Text>
        <Trans id="check.intro">
          Paste a skill's SKILL.md or a plugin's plugin.json to see the points that the rubric which scored the
          published data gives for what the file decides on its own, before the next collection reads it. The check runs
          in your browser: the text is not uploaded or stored.
        </Trans>
      </Text>
      <ToggleButtons
        label={t({ id: 'check.fileKind', message: 'File' })}
        options={[
          { value: 'skill', label: fileNames.skill },
          { value: 'plugin', label: fileNames.plugin },
        ]}
        value={kind}
        onSelect={setKind}
      />
      <Textarea
        label={t({ id: 'check.text', message: `Text of ${fileName}` })}
        value={text}
        onChange={(event) => setText(event.currentTarget.value)}
        autosize
        minRows={8}
        maxRows={24}
        spellCheck={false}
        styles={{ input: { fontFamily: 'var(--mantine-font-family-monospace)' } }}
      />
      <Text role="status">
        {signals === undefined && text.trim() !== '' && (
          <Trans id="check.notJson">This text is not a JSON object, so no signal can be read.</Trans>
        )}
      </Text>
      {signals !== undefined && <Results rubric={rubric} signals={signals} />}
    </Stack>
  );
}
