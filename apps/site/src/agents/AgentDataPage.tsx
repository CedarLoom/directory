import { Trans } from '@lingui/react/macro';
import { Anchor, Code, List, Stack, Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';
import { ExternalLink } from '../layout/ExternalLink.tsx';
import { kinds } from '../vocabulary.ts';
import './catalog.ts';

const dataPath = `${import.meta.env.BASE_URL}data/v1/`;
const dataKinds = [...kinds, 'extension'] as const;
const indexSchema = 'https://github.com/CedarLoom/directory/blob/main/packages/contracts/schemas/v1/index.schema.json';

function DataLink({ path }: { path: string }) {
  return (
    <Anchor href={`${dataPath}${path}`} underline="always">
      <Code>{path}</Code>
    </Anchor>
  );
}

function Links({ paths }: { paths: readonly string[] }) {
  return paths.map((path, index) => (
    <span key={path}>
      {index > 0 && ', '}
      <DataLink path={path} />
    </span>
  ));
}

function Field({ name, children }: { name: string; children: ReactNode }) {
  return (
    <List.Item>
      <Code>{name}</Code>: {children}
    </List.Item>
  );
}

function FeedFile() {
  return (
    <List.Item>
      <Anchor href={`${import.meta.env.BASE_URL}feed.xml`} underline="always">
        <Code>feed.xml</Code>
      </Anchor>
      :{' '}
      <Trans id="agents.feed">
        an Atom feed beside the data folder, at the site's root, with one entry for each scored item (skill or plugin)
        added or whose score total changed since the previous published run: the item's name, kind, new score and rubric
        version, and a link to its page.
      </Trans>
    </List.Item>
  );
}

function Files({ tags }: { tags: readonly string[] }) {
  return (
    <section aria-labelledby="files-heading">
      <Title order={2} id="files-heading">
        <Trans id="agents.filesHeading">Files</Trans>
      </Title>
      <List>
        <List.Item>
          <DataLink path="index.json" />: <Trans id="agents.index">one row for every item.</Trans>
        </List.Item>
        <List.Item>
          <Code>kinds/&lt;kind&gt;.json</Code>: <Trans id="agents.kinds">the rows of one kind, for each kind:</Trans>{' '}
          <Links paths={dataKinds.map((kind) => `kinds/${kind}.json`)} />.
        </List.Item>
        <List.Item>
          <Code>tags/&lt;tag&gt;.json</Code>:{' '}
          <Trans id="agents.tags">the rows with one tag, for each tag an item has in this run.</Trans>
          {tags.length > 0 && (
            <>
              {' '}
              <Links paths={tags.map((tag) => `tags/${tag}.json`)} />
            </>
          )}
        </List.Item>
        <List.Item>
          <Code>records/&lt;kind&gt;/&lt;id&gt;.json</Code>:{' '}
          <Trans id="agents.records">
            the full record of one item, by the kind and id of its row: its score with each measurement, flags, license,
            links and install facts; an extension's record holds its optional version and contributions instead of a
            score.
          </Trans>
        </List.Item>
        <List.Item>
          <DataLink path="meta.json" />:{' '}
          <Trans id="agents.meta">the time of the run, the schema and rubric versions and the sources read.</Trans>
        </List.Item>
        <FeedFile />
      </List>
    </section>
  );
}

function Fields() {
  return (
    <section aria-labelledby="fields-heading">
      <Title order={2} id="fields-heading">
        <Trans id="agents.fieldsHeading">Fields of a row</Trans>
      </Title>
      <Text>
        <Trans id="agents.fieldsIntro">
          The index and each slice hold schemaVersion, which is 7, and items, the rows ordered by kind and id. A field
          the list marks as optional is left out where it has no value. The{' '}
          <ExternalLink href={indexSchema}>JSON Schema</ExternalLink> states each field and its type; the Directory's
          own parser also checks rules the JSON Schema does not hold, such as the sentence count of a summary or a
          reason.
        </Trans>
      </Text>
      <List>
        <ListingFields />
        <SkillsShFields />
        <StateFields />
      </List>
    </section>
  );
}

/** What an item is, where it lives and how it scores. */
function ListingFields() {
  return (
    <>
      <Field name="id">
        <Trans id="agents.field.id">the item's id, also the name of its record file.</Trans>
      </Field>
      <Field name="kind">
        <Trans id="agents.field.kind">one of the kinds above.</Trans>
      </Field>
      <Field name="name">
        <Trans id="agents.field.name">the item's name.</Trans>
      </Field>
      <Field name="owner, repo">
        <Trans id="agents.field.repo">the GitHub owner and repository that hold the item; optional.</Trans>
      </Field>
      <Field name="score">
        <Trans id="agents.field.score">
          the score from 0 to 100 by the rubric of the item's kind, which the method page shows; optional, and never set
          for an extension, which no rubric scores.
        </Trans>
      </Field>
      <Field name="stars">
        <Trans id="agents.field.stars">the GitHub stars of the item's repository; optional.</Trans>
      </Field>
      <Field name="starsGained30d">
        <Trans id="agents.field.starsGained30d">
          the stars gained since the newest count 30 or more days before the run, negative for a loss; optional.
        </Trans>
      </Field>
      <Field name="agents">
        <Trans id="agents.field.agents">
          the coding agents a skill or plugin works in: claude-code, codex, antigravity, opencode, copilot-cli or orca,
          read from the files it ships and, for a plugin's claude-code, from a Claude Code marketplace that lists it or
          its .claude-plugin/plugin.json; an agent left out may still work; skills and plugins only.
        </Trans>
      </Field>
      <Field name="category">
        <Trans id="agents.field.category">
          the area the item serves: workflow, memory-notes, accounts-usage, code-quality, release-ci or domain-tools,
          from the curated file curation/categories.json of the repository; optional.
        </Trans>
      </Field>
    </>
  );
}

/** Optional public popularity fields from skills.sh, present only on matched skill rows. */
function SkillsShFields() {
  return (
    <>
      <Field name="installs">
        <Trans id="agents.field.installs">
          all-time installs reported by skills.sh for a skill, part of its score; optional.
        </Trans>
      </Field>
      <Field name="installs24h">
        <Trans id="agents.field.installs24h">
          24-hour installs on the skills.sh Trending board for a skill; optional.
        </Trans>
      </Field>
      <Field name="hotChange24h">
        <Trans id="agents.field.hotChange24h">
          24-hour install change on the skills.sh Hot board for a skill; optional.
        </Trans>
      </Field>
      <Field name="hotRank">
        <Trans id="agents.field.hotRank">1-based rank on the skills.sh Hot board for a skill; optional.</Trans>
      </Field>
    </>
  );
}

/** The license, fit, listing, maintenance and flags of an item. */
function StateFields() {
  return (
    <>
      <Field name="licenseClass">
        <Trans id="agents.field.licenseClass">
          permissive, copyleft, source-available, none, or withheld where the item withholds its license.
        </Trans>
      </Field>
      <Field name="fit">
        <Trans id="agents.field.fit">complements, overlaps, may-conflict or not-assessed.</Trans>
      </Field>
      <Field name="fitReason">
        <Trans id="agents.field.fitReason">
          why the item has its fit, in the Directory's own words or by the signals that set it; optional, absent for
          not-assessed.
        </Trans>
      </Field>
      <Field name="listedOfficial">
        <Trans id="agents.field.listedOfficial">
          whether the official Claude Code or Codex plugin catalog lists the item.
        </Trans>
      </Field>
      <Field name="fromMakers">
        <Trans id="agents.field.fromMakers">
          true where the item lives in a repository of the makers of the Directory; optional.
        </Trans>
      </Field>
      <Field name="pushedAt">
        <Trans id="agents.field.pushedAt">the time of the last push to the repository; optional.</Trans>
      </Field>
      <Field name="archived">
        <Trans id="agents.field.archived">whether the repository is archived.</Trans>
      </Field>
      <Field name="flagCount">
        <Trans id="agents.field.flagCount">
          the number of safety flags of the item's record: the flags its rubric takes points off for. The other flags of
          the record are information labels, such as declared capabilities, and cost no points.
        </Trans>
      </Field>
      <Field name="tags">
        <Trans id="agents.field.tags">the item's tags, each with its own slice.</Trans>
      </Field>
      <Field name="summary">
        <Trans id="agents.field.summary">a short summary a language model wrote from the item's text; optional.</Trans>
      </Field>
    </>
  );
}

/** The addresses and fields of the data files, for agents and programs that read the Directory. */
export function AgentDataPage({ tags }: { tags: readonly string[] }) {
  return (
    <Stack gap="lg">
      <Title order={1}>
        <Trans id="agents.heading">Data for agents</Trans>
      </Title>
      <Text>
        <Trans id="agents.intro">
          The Directory's data is a set of static JSON files, renewed with each daily run and released under the MIT
          license. An agent or a program reads them with plain requests, without a key. The addresses stay the same from
          run to run: the files below are under <Code>{dataPath}</Code>. A slice by kind or tag holds the rows of the
          index for that kind or tag, so an agent need not load the whole index.
        </Trans>
      </Text>
      <Files tags={tags} />
      <Fields />
    </Stack>
  );
}
