import { Trans, useLingui } from '@lingui/react/macro';
import { Stack, Text } from '@mantine/core';
import type { ItemRecord } from '../data-types.ts';

type Summary = NonNullable<ItemRecord['summary']>;

function SourceNote({ kind, model, date }: { kind: ItemRecord['kind']; model: string; date: string }) {
  if (kind === 'skill')
    return (
      <Trans id="item.summaryFromSkill">
        Generated from its SKILL.md by {model} on {date}; it can be wrong.
      </Trans>
    );
  if (kind === 'agent' || kind === 'output-style')
    return (
      <Trans id="item.summaryFromFile">
        Generated from its own file by {model} on {date}; it can be wrong.
      </Trans>
    );
  return (
    <Trans id="item.summaryFromReadme">
      Generated from the README by {model} on {date}; it can be wrong.
    </Trans>
  );
}

/** What the item does in the Directory's own words, with the text, the model and the date it was generated. */
export function GeneratedSummary({ kind, summary }: { kind: ItemRecord['kind']; summary: Summary }) {
  const { i18n } = useLingui();
  const date = i18n.date(summary.generatedAt, { dateStyle: 'long', timeZone: 'UTC' });
  return (
    <Stack gap={4}>
      <Text size="lg">{summary.text}</Text>
      <Text size="sm" c="dimmed">
        <SourceNote kind={kind} model={summary.model} date={date} />
      </Text>
    </Stack>
  );
}
