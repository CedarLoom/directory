import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import { Trans, useLingui } from '@lingui/react/macro';
import { List, Text, Title } from '@mantine/core';
import type { ItemRecord } from '../data-types.ts';
import './catalog.ts';

type Review = NonNullable<Extract<ItemRecord, { kind: 'skill' }>['review']>;
type Checks = Review['checks'];

// In the order of the checklist the model answers.
const checkLabels: readonly [keyof Checks, MessageDescriptor][] = [
  ['whenToUse', msg({ id: 'item.review.whenToUse', message: 'States clearly when to use it' })],
  ['steps', msg({ id: 'item.review.steps', message: 'Gives steps or a procedure' })],
  ['examples', msg({ id: 'item.review.examples', message: 'Includes examples' })],
  ['limits', msg({ id: 'item.review.limits', message: 'Names its limits or risks' })],
  ['toolAccess', msg({ id: 'item.review.toolAccess', message: 'Asks for no more tool access than its task needs' })],
];

const answerLabels = {
  yes: msg({ id: 'item.review.yes', message: 'Yes' }),
  partly: msg({ id: 'item.review.partly', message: 'Partly' }),
  no: msg({ id: 'item.review.no', message: 'No' }),
} satisfies Record<Checks[keyof Checks]['answer'], MessageDescriptor>;

/** The model's checklist review of a skill's text with the model and date, labeled apart from the score. */
export function AiReview({ review }: { review: Review }) {
  const { i18n } = useLingui();
  const { model } = review;
  const date = i18n.date(review.generatedAt, { dateStyle: 'long', timeZone: 'UTC' });
  return (
    <section aria-labelledby="review-heading">
      <Title order={2} id="review-heading">
        <Trans id="item.reviewHeading">AI review by {model}; it can be wrong</Trans>
      </Title>
      <Text size="sm" c="dimmed">
        <Trans id="item.reviewNote">
          Written from its SKILL.md on {date}. It is not part of the score and changes no flag.
        </Trans>
      </Text>
      <List mt="xs">
        {checkLabels.map(([check, label]) => (
          <List.Item key={check}>
            <Text span fw={600}>
              {i18n._(label)}: {i18n._(answerLabels[review.checks[check].answer])}.
            </Text>{' '}
            {review.checks[check].reason}
          </List.Item>
        ))}
      </List>
    </section>
  );
}
