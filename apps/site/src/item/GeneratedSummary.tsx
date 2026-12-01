import { Trans } from '@lingui/react/macro';
import { Stack, Text } from '@mantine/core';
import type { ItemRecord } from '../data-types.ts';

type Summary = NonNullable<ItemRecord['summary']>;

function SourceNote({ kind, model }: { kind: ItemRecord['kind']; model: string }) {
  if (kind === 'skill')
    return <Trans id="item.summaryFromSkill">Generated from its SKILL.md by {model}; it can be wrong.</Trans>;
  if (kind === 'agent' || kind === 'output-style')
    return <Trans id="item.summaryFromFile">Generated from its own file by {model}; it can be wrong.</Trans>;
  return <Trans id="item.summaryFromReadme">Generated from the README by {model}; it can be wrong.</Trans>;
}

/** What the item does in the Directory's own words, with the text and the model it was generated from. */
export function GeneratedSummary({ kind, summary }: { kind: ItemRecord['kind']; summary: Summary }) {
  return (
    <Stack gap={4}>
      <Text size="lg">{summary.text}</Text>
      <Text size="sm" c="dimmed">
        <SourceNote kind={kind} model={summary.model} />
      </Text>
    </Stack>
  );
}
