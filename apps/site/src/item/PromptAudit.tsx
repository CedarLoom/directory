import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import { Trans, useLingui } from '@lingui/react/macro';
import { List, Text, Title } from '@mantine/core';
import type { ItemRecord } from '../data-types.ts';
import { criterionName } from '../labels.ts';
import './catalog.ts';

type Audited = Extract<ItemRecord, { kind: 'skill' | 'plugin' }>;
type Audit = NonNullable<Audited['audit']>;
type Judged = NonNullable<NonNullable<Audited['score']>['judged']>;

const answerLabels = {
  yes: msg({ id: 'item.audit.yes', message: 'Yes' }),
  partly: msg({ id: 'item.audit.partly', message: 'Partly' }),
  no: msg({ id: 'item.audit.no', message: 'No' }),
} satisfies Record<Audit['answers'][string]['answer'], MessageDescriptor>;

/** The model's answers to the rubric's judged criteria with their points, labeled as model-judged and apart from the score. */
export function PromptAudit({ audit, judged }: { audit: Audit; judged: Judged }) {
  const { i18n } = useLingui();
  const { model } = judged;
  const total = i18n.number(judged.total);
  const date = i18n.date(audit.judgedAt, { dateStyle: 'long', timeZone: 'UTC' });
  return (
    <section aria-labelledby="audit-heading">
      <Title order={2} id="audit-heading">
        <Trans id="item.auditHeading">
          Prompt audit: {total} of 100, model-judged by {model}
        </Trans>
      </Title>
      <Text size="sm" c="dimmed">
        <Trans id="item.auditNote">
          Judged from its text on {date} with the fixed criteria of its rubric. It is kept apart from the score, which
          checks alone give, and it can be wrong.
        </Trans>
      </Text>
      <List mt="xs">
        {judged.parts.map(({ criterion, points, max }) => {
          const answer = audit.answers[criterion];
          return (
            <List.Item key={criterion}>
              <Text span fw={600}>
                {criterionName(i18n, criterion)}:{' '}
                {answer === undefined ? '' : `${i18n._(answerLabels[answer.answer])}, `}
                <Trans id="item.auditPoints">
                  {i18n.number(points)} of {i18n.number(max)}
                </Trans>
                .
              </Text>{' '}
              {answer?.reason}
            </List.Item>
          );
        })}
      </List>
    </section>
  );
}
