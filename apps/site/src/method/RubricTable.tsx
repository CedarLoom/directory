import { highStakesTopics } from '@directory/scoring/high-stakes';
import { Trans, useLingui } from '@lingui/react/macro';
import { Table, Text, Title } from '@mantine/core';
import type { Rubric } from '../data-types.ts';
import { criterionName, flagLabels, groupLabels, highStakesTopicLabels, kindLabels, signalName } from '../labels.ts';
import { ScrollTable } from '../layout/ScrollTable.tsx';
import './catalog.ts';

/** The signals that give points only when another signal of the record is true or above 0, by that signal. */
function Gates({ rubric }: { rubric: Rubric }) {
  const { i18n } = useLingui();
  const gates = new Map<string, string[]>();
  for (const { id, gate } of rubric.signals)
    if (gate !== undefined) gates.set(gate, [...(gates.get(gate) ?? []), signalName(i18n, id)]);
  return [...gates].map(([gateId, gated]) => {
    const signals = gated.join(', ');
    const gate = signalName(i18n, gateId);
    return (
      <p key={gateId}>
        <Trans id="method.gate">
          {signals}: no points without {gate}, so an empty item gets none.
        </Trans>
      </p>
    );
  });
}

function Penalties({ rubric }: { rubric: Rubric }) {
  const { i18n } = useLingui();
  if (rubric.flagPenalties.length === 0) return null;
  return (
    <p>
      <Trans id="method.penalties">Safety points lost per flag:</Trans>{' '}
      {rubric.flagPenalties.map(({ flag, points }) => `${i18n._(flagLabels[flag])} ${i18n.number(points)}`).join('; ')}
    </p>
  );
}

/** The rubric's high-stakes rule with the topics and the words that name them. */
function HighStakes({ rubric }: { rubric: Rubric }) {
  const { i18n } = useLingui();
  if (!('highStakes' in rubric) || rubric.highStakes === undefined) return null;
  const max = i18n.number(rubric.highStakes.maxTotal);
  return (
    <>
      <p>
        <Trans id="method.highStakes">
          High stakes: an item whose name, description or Markdown # headings outside code blocks name a topic below, or
          the tags of a repository that is the item, carries the high-stakes label, and its page asks to read every line
          before use. It scores at most {max} points, below the high band, unless it ships tests or evals and allows no
          unrestricted Bash. A confident but wrong item on these topics does more harm than none, so a high score needs
          this proof.
        </Trans>
      </p>
      <ul>
        {highStakesTopics.map(({ topic, words }) => (
          <li key={topic}>
            {i18n._(highStakesTopicLabels[topic])}: {words.join(', ')}
          </li>
        ))}
      </ul>
    </>
  );
}

/** The rubric's model-judged criteria with their questions and points, and the model that judges them. */
function Judged({ rubric }: { rubric: Rubric }) {
  const { i18n } = useLingui();
  if (rubric.schemaVersion !== 4) return null;
  const { model, effort, maxInputBytes, instructions, criteria } = rubric.judged;
  const bytes = i18n.number(maxInputBytes);
  return (
    <>
      <Text fw={600} mt="sm">
        <Trans id="method.judgedHeading">
          Model-judged, apart from the score above: {model} at {effort} effort reads at most {bytes} bytes of the item's
          text, out of 100 points
        </Trans>
      </Text>
      <Text size="sm">
        <Trans id="method.judgedInstructions">The instructions it gets before the questions:</Trans> {instructions}
      </Text>
      <ScrollTable
        headers={[
          <Trans key="method.criterion" id="method.criterion">
            Criterion
          </Trans>,
          <Trans key="method.question" id="method.question">
            Question
          </Trans>,
          <Trans key="method.criterionPoints" id="method.criterionPoints">
            Points
          </Trans>,
        ]}
      >
        {criteria.map((criterion) => (
          <Table.Tr key={criterion.id}>
            <Table.Th scope="row">{criterionName(i18n, criterion.id)}</Table.Th>
            <Table.Td>{criterion.question}</Table.Td>
            <Table.Td data-numeric>{i18n.number(criterion.max)}</Table.Td>
          </Table.Tr>
        ))}
      </ScrollTable>
    </>
  );
}

/** The signals of one kind's rubric with their maximum points. */
export function RubricTable({ rubric }: { rubric: Rubric }) {
  const { i18n } = useLingui();
  const kind = i18n._(kindLabels[rubric.kind]);
  const version = rubric.version;
  return (
    <section aria-labelledby={`rubric-${rubric.kind}`}>
      <Title order={3} id={`rubric-${rubric.kind}`}>
        <Trans id="method.rubricHeading">
          {kind}, rubric {version}
        </Trans>
      </Title>
      <ScrollTable
        headers={[
          <Trans key="method.signal" id="method.signal">
            Signal
          </Trans>,
          <Trans key="method.group" id="method.group">
            Group
          </Trans>,
          <Trans key="method.maxPoints" id="method.maxPoints">
            Points
          </Trans>,
        ]}
      >
        {rubric.signals.map((signal) => (
          <Table.Tr key={signal.id}>
            <Table.Th scope="row" id={`signal-${rubric.kind}-${signal.id}`}>
              {signalName(i18n, signal.id)}
            </Table.Th>
            <Table.Td>{i18n._(groupLabels[signal.group])}</Table.Td>
            <Table.Td data-numeric>{i18n.number(signal.max)}</Table.Td>
          </Table.Tr>
        ))}
      </ScrollTable>
      <Gates rubric={rubric} />
      <Penalties rubric={rubric} />
      <HighStakes rubric={rubric} />
      <Judged rubric={rubric} />
    </section>
  );
}
