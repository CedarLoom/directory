import type { MessageDescriptor } from '@lingui/core';
import { Trans, useLingui } from '@lingui/react/macro';
import { Checkbox, Group, NativeSelect, SimpleGrid, Stack, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import type { Kind } from '../data-types.ts';
import type { ChoiceCounts } from '../filter-rows.ts';
import { categoryLabels, codeUseLabels, licenseClassLabels, maintenanceLabels } from '../labels.ts';
import type { ListFilters as Filters } from '../list-search.ts';
import * as vocabulary from '../vocabulary.ts';
import { BoundInput } from './BoundInput.tsx';
import './catalog.ts';

export interface ListFiltersProps {
  kind: Kind | undefined;
  filters: Filters;
  tags: readonly string[];
  counts: ChoiceCounts;
  onChange: (patch: Partial<Filters>) => void;
}

function Choices<T extends string>(props: {
  label: ReactNode;
  options: readonly T[];
  /** A message to translate, or a product name shown as it is. */
  labels: Readonly<Record<T, MessageDescriptor | string>>;
  /** The items each option would show with the other filters as set. */
  counts: ReadonlyMap<string, number>;
  value: readonly T[];
  onChange: (value: T[]) => void;
}) {
  const { i18n } = useLingui();
  return (
    <Checkbox.Group
      label={props.label}
      value={[...props.value]}
      onChange={(value) => props.onChange(props.options.filter((option) => value.includes(option)))}
    >
      <Stack gap="xs" mt="xs">
        {props.options.map((option) => {
          const label = props.labels[option];
          const count = props.counts.get(option) ?? 0;
          return (
            <Checkbox
              key={option}
              value={option}
              label={
                // One element, so the label's flex layout keeps the space before the count.
                <span>
                  {typeof label === 'string' ? label : i18n._(label)}{' '}
                  <Text span c="dimmed" size="sm">
                    <Trans id="filter.optionCount">({count})</Trans>
                  </Text>
                </span>
              }
            />
          );
        })}
      </Stack>
    </Checkbox.Group>
  );
}

/** The score bounds; a list of extensions, which have no score, has none. */
function ScoreBounds({ kind, filters, onChange }: Pick<ListFiltersProps, 'kind' | 'filters' | 'onChange'>) {
  const scoreInvalid = <Trans id="filter.scoreInvalid">Enter a number from 0 to 100.</Trans>;
  if (kind === 'extension') return null;
  return (
    <Group grow align="start">
      <BoundInput
        label={<Trans id="filter.scoreMin">Score from</Trans>}
        invalidText={scoreInvalid}
        integer={false}
        min={0}
        max={100}
        value={filters.scoreMin}
        onChange={(scoreMin) => onChange({ scoreMin })}
      />
      <BoundInput
        label={<Trans id="filter.scoreMax">Score to</Trans>}
        invalidText={scoreInvalid}
        integer={false}
        min={0}
        max={100}
        value={filters.scoreMax}
        onChange={(scoreMax) => onChange({ scoreMax })}
      />
    </Group>
  );
}

function Bounds({ kind, filters, onChange }: Pick<ListFiltersProps, 'kind' | 'filters' | 'onChange'>) {
  const starsInvalid = <Trans id="filter.starsInvalid">Enter a whole number of 0 or more.</Trans>;
  return (
    <Stack gap="xs">
      <ScoreBounds kind={kind} filters={filters} onChange={onChange} />
      <Group grow align="start">
        <BoundInput
          label={<Trans id="filter.starsMin">Stars from</Trans>}
          invalidText={starsInvalid}
          min={0}
          value={filters.starsMin}
          onChange={(starsMin) => onChange({ starsMin })}
        />
        <BoundInput
          label={<Trans id="filter.starsMax">Stars to</Trans>}
          invalidText={starsInvalid}
          min={0}
          value={filters.starsMax}
          onChange={(starsMax) => onChange({ starsMax })}
        />
      </Group>
      <BoundInput
        label={<Trans id="filter.gainMin">Stars gained in 30 days, at least</Trans>}
        invalidText={<Trans id="filter.gainInvalid">Enter a whole number, such as 10 or -5.</Trans>}
        value={filters.gainMin}
        onChange={(gainMin) => onChange({ gainMin })}
      />
    </Stack>
  );
}

function TagAndToggles({ filters, tags, onChange }: Omit<ListFiltersProps, 'kind'>) {
  const { t } = useLingui();
  return (
    <Stack gap="xs">
      {/* Without tags in the rows the choice has nothing to offer, unless the address holds one to clear. */}
      {(tags.length > 0 || filters.tag !== '') && (
        <NativeSelect
          label={<Trans id="filter.tag">Tag</Trans>}
          value={filters.tag}
          data={[
            { value: '', label: t({ id: 'filter.anyTag', message: 'Any tag' }) },
            // A tag from the address that no row has stays shown, so it can be cleared.
            ...(filters.tag === '' || tags.includes(filters.tag) ? tags : [filters.tag, ...tags]),
          ]}
          onChange={(event) => onChange({ tag: event.currentTarget.value })}
        />
      )}
      <Checkbox
        label={<Trans id="filter.noFlags">Only items without safety flags</Trans>}
        checked={filters.noFlags}
        onChange={(event) => onChange({ noFlags: event.currentTarget.checked })}
      />
      <Checkbox
        label={<Trans id="filter.official">Only items listed in the official catalog</Trans>}
        checked={filters.official}
        onChange={(event) => onChange({ official: event.currentTarget.checked })}
      />
      <Checkbox
        label={<Trans id="filter.makers">Only items from the makers of this Directory</Trans>}
        checked={filters.makers}
        onChange={(event) => onChange({ makers: event.currentTarget.checked })}
      />
    </Stack>
  );
}

/** The categories with items under the other filters, and any chosen one, so a choice from the address can be cleared. */
function CategoryChoices({ filters, counts, onChange }: Pick<ListFiltersProps, 'filters' | 'counts' | 'onChange'>) {
  const options = vocabulary.categories.filter(
    (option) => (counts.category.get(option) ?? 0) > 0 || filters.category.includes(option),
  );
  if (options.length === 0) return null;
  return (
    <Choices
      label={<Trans id="filter.category">Category</Trans>}
      options={options}
      labels={categoryLabels}
      counts={counts.category}
      value={filters.category}
      onChange={(category) => onChange({ category })}
    />
  );
}

/** The filter fields of the list; each change reports only the fields it sets. */
export function ListFilters({ kind, filters, tags, counts, onChange }: ListFiltersProps) {
  return (
    <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="lg">
      <CategoryChoices filters={filters} counts={counts} onChange={onChange} />
      <TagAndToggles filters={filters} tags={tags} counts={counts} onChange={onChange} />
      <Bounds kind={kind} filters={filters} onChange={onChange} />
      {kind !== 'extension' && (
        <Choices
          label={<Trans id="filter.agent">Works in</Trans>}
          options={vocabulary.codingAgents}
          labels={vocabulary.agentNames}
          counts={counts.agent}
          value={filters.agent}
          onChange={(agent) => onChange({ agent })}
        />
      )}
      <Choices
        label={<Trans id="filter.license">License</Trans>}
        options={vocabulary.licenseClasses}
        labels={licenseClassLabels}
        counts={counts.license}
        value={filters.license}
        onChange={(license) => onChange({ license })}
      />
      <Choices
        label={<Trans id="filter.maintenance">Maintenance</Trans>}
        options={vocabulary.maintenanceStates}
        labels={maintenanceLabels}
        counts={counts.maintenance}
        value={filters.maintenance}
        onChange={(maintenance) => onChange({ maintenance })}
      />
      <Choices
        label={<Trans id="filter.code">Code</Trans>}
        options={vocabulary.codeUses}
        labels={codeUseLabels}
        counts={counts.code}
        value={filters.code}
        onChange={(code) => onChange({ code })}
      />
    </SimpleGrid>
  );
}
