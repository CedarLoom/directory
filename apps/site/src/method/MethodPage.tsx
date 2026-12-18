import fontLicense from '@cedarloom/design-tokens/fonts/OFL.txt?url';
import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import { Plural, Trans, useLingui } from '@lingui/react/macro';
import { Anchor, List, Stack, Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';
import type { AuditRunFile, MetaFile, Rubric } from '../data-types.ts';
import { highPenalty } from '../flag-severity.ts';
import { scoreBandLabels } from '../labels.ts';
import { ExternalLink } from '../layout/ExternalLink.tsx';
import { newIssueUrl } from '../new-issue-url.ts';
import { scoreBands } from '../score-band.ts';
import { formatUsd } from './audit-cost.ts';
import { RubricTable } from './RubricTable.tsx';
import './catalog.ts';

const sourceLabels: Readonly<Record<string, MessageDescriptor>> = {
  'official-marketplace': msg({
    id: 'source.official-marketplace',
    message: 'The official Claude Code plugin catalog',
  }),
  'community-marketplace': msg({ id: 'source.community-marketplace', message: 'The community plugin catalogs' }),
  'anthropic-marketplaces': msg({
    id: 'source.anthropic-marketplaces',
    message: 'The catalogs of five more official Anthropic repositories',
  }),
  'codex-marketplace': msg({ id: 'source.codex-marketplace', message: 'The official Codex plugin catalog' }),
  github: msg({ id: 'source.github', message: 'GitHub: repository facts, stars and a search by topic' }),
  'skills-sh': msg({ id: 'source.skills-sh', message: 'skills.sh: All time, Trending and Hot skill lists' }),
  seeds: msg({ id: 'source.seeds', message: 'A curated list of repositories' }),
};

// The repositories behind each source, by GitHub owner and name.
const sourceRepositories: Readonly<Record<string, readonly string[]>> = {
  'official-marketplace': ['anthropics/claude-plugins-official'],
  'community-marketplace': ['anthropics/claude-plugins-community', 'anthropics/healthcare'],
  'anthropic-marketplaces': [
    'anthropics/skills',
    'anthropics/knowledge-work-plugins',
    'anthropics/life-sciences',
    'anthropics/claude-for-legal',
    'anthropics/financial-services',
  ],
  'codex-marketplace': ['openai/plugins'],
};

function MethodSection({ id, title, children }: { id: string; title: MessageDescriptor; children: ReactNode }) {
  const { i18n } = useLingui();
  return (
    <section aria-labelledby={id}>
      <Title order={2} id={id}>
        {i18n._(title)}
      </Title>
      {children}
    </section>
  );
}

/** The table of contents: a link to each section. */
function Contents() {
  const { t, i18n } = useLingui();
  return (
    <nav aria-label={t({ id: 'method.contents', message: 'On this page' })} className="method-contents">
      <List>
        {sections.map((section) => (
          <List.Item key={section.id}>
            <Anchor href={`#${section.id}`}>{i18n._(section.title)}</Anchor>
          </List.Item>
        ))}
      </List>
    </nav>
  );
}

function RepositoryLinks({ repositories }: { repositories: readonly string[] }) {
  return (
    <>
      {' ('}
      {repositories.map((repository, index) => (
        <span key={repository}>
          {index > 0 && ', '}
          <ExternalLink href={`https://github.com/${repository}`}>{repository}</ExternalLink>
        </span>
      ))}
      {')'}
    </>
  );
}

function Sources({ meta }: { meta: MetaFile }) {
  const { i18n } = useLingui();
  return (
    <>
      <List>
        {meta.sources.map((source) => {
          const label = sourceLabels[source.id];
          const readAt = i18n.date(source.readAt, { dateStyle: 'long', timeZone: 'UTC' });
          const name = label === undefined ? source.id : i18n._(label);
          const repositories = sourceRepositories[source.id];
          return (
            <List.Item key={source.id}>
              <Trans id="method.sourceRead">
                {name}, read {readAt}
              </Trans>
              {repositories !== undefined && <RepositoryLinks repositories={repositories} />}
            </List.Item>
          );
        })}
      </List>
      <Text>
        <Trans id="method.catalogs">
          Plugin catalogs are Claude Code plugin marketplaces: the marketplace files that /plugin marketplace add reads.
          The collector reads them to find plugins, and each plugin's page names the catalogs that list it with their
          install commands. A marketplace of one plugin lists that plugin regardless of star rank. The official Codex
          catalog, .agents/plugins/marketplace.json of openai/plugins, adds its plugins without a Claude Code install
          command. A plugin without .claude-plugin/plugin.json is read by its Codex manifest, .codex-plugin/plugin.json,
          else by a plugin.json at its root with the Agent Plugins schema, whose MCP servers are in mcp.json.
        </Trans>
      </Text>
      <Text>
        <Trans id="method.skillLocations">
          In a plugin folder or at a repository root, a skill is a subfolder with a SKILL.md file in skills/,
          skills/.curated/, skills/.experimental/, skills/.system/, .claude/skills/ or .agents/skills/, or in a folder
          that the paths field of a skills.sh.json file names, all places the skills CLI reads too. A plugin manifest's
          skills paths add to these, and a repository with SKILL.md at its root is one skill. A skill whose SKILL.md
          sets metadata.internal to true, which hides it in the skills CLI, is not listed.
        </Trans>
      </Text>
      <Places />
    </>
  );
}

/** How the skills get their places. */
function Places() {
  return (
    <Text>
      <Trans id="method.places">
        Skills grow up to 2,000 places. A listed skill stays while it is live on GitHub and not excluded. Each daily run
        reads the public All time, Trending and Hot lists on skills.sh and adds up to 100 new skills across all three
        lists, and fills up to 300 baseline places in turns by repository stars when fewer than 300 skills stay from
        earlier runs.
      </Trans>
    </Text>
  );
}

function Bands() {
  const { t, i18n } = useLingui();
  const lowestEdge = Math.min(...scoreBands.map(({ from }) => from));
  const bands = new Intl.ListFormat(i18n.locale, { type: 'conjunction' }).format([
    ...scoreBands.map(({ band, from }) => {
      const name = i18n._(scoreBandLabels[band]);
      const points = i18n.number(from);
      return t({ id: 'method.bandFrom', message: `${name} from ${points}` });
    }),
    t({ id: 'method.bandBelow', message: `${i18n._(scoreBandLabels['very-low'])} below ${i18n.number(lowestEdge)}` }),
  ]);
  return <Trans id="method.bands">The list and the item pages name the band of each score: {bands}.</Trans>;
}

/** The method in plain words, before its details. */
function InShort() {
  return (
    <List>
      <List.Item>
        <Trans id="method.short.rubric">
          Every skill and plugin for coding agents in the Directory gets a score from 0 to 100. A program computes it
          from public facts with the rubric of the item's kind: a published list of what is measured and how many points
          each measurement is worth, shown below. A CedarLoom extension gets no score until a rubric for extensions
          exists.
        </Trans>
      </List.Item>
      <List.Item>
        <Trans id="method.short.noPerson">No person scores an item, and no score is set by hand.</Trans>
      </List.Item>
      <List.Item>
        <Trans id="method.short.stars">
          Reception is weighted alongside maintenance, quality, content and safety. For a skill it counts the skill's
          own skills.sh installs, its repository's stars and the stars it gained in 30 days; for a plugin the stars and
          the star gain.
        </Trans>
      </List.Item>
      <List.Item>
        <Trans id="method.short.itemPage">Each item's page shows where every point of its score came from.</Trans>
      </List.Item>
      <List.Item>
        <Bands />
      </List.Item>
    </List>
  );
}

function NotMeasured() {
  return (
    <>
      <List>
        <List.Item>
          <Trans id="method.notMeasured.works">
            Whether an item works or does what it describes: nothing is installed or run.
          </Trans>
        </List.Item>
        <List.Item>
          <Trans id="method.notMeasured.audit">
            Security: safety flags point at patterns that need care; they are no audit, and an item without flags is not
            proven safe.
          </Trans>
        </List.Item>
        <List.Item>
          <Trans id="method.notMeasured.stars">
            Per-item popularity beyond installs: stars and the star gain count for the whole repository, not for one
            item inside a multi-item repository. Only a skill's skills.sh install count is its own. Trending or Hot
            rankings on skills.sh leave the score as it is.
          </Trans>
        </List.Item>
        <List.Item>
          <Trans id="method.notMeasured.tokens">Token counts are estimates: characters divided by four.</Trans>
        </List.Item>
        <List.Item>
          <Trans id="method.notMeasured.themesWorkflows">
            Plugin themes and workflows: they are not counted and only keep the plugin from counting as empty; a .js
            file directly in a workflow folder, or one that the manifest names as a workflow, raises a flag, as Claude
            Code runs it as code. Plugin files more than two subfolders below a component folder and manifest paths
            outside the plugin folder are not read.
          </Trans>
        </List.Item>
      </List>
    </>
  );
}

function ContentFacts() {
  return (
    <>
      <List>
        <List.Item>
          <Trans id="method.contentFacts.names">
            Component names: the folder name of each skill, the file name of each agent and command without .md, the key
            of a command in the manifest's commands map and of each MCP server in its configuration, read at the
            component locations the plugin manifest names; ten per kind in code unit order, and the count gives the
            rest.
          </Trans>
        </List.Item>
        <List.Item>
          <Trans id="method.contentFacts.tools">
            Tools its skills and agents name: the tool classes that the allowed-tools field of each skill's SKILL.md and
            the tools field of each agent file name, together, and whether an agent names no tools and so can use every
            tool of the session; not shown when one of these files cannot be read.
          </Trans>
        </List.Item>
        <List.Item>
          <Trans id="method.contentFacts.code">
            Code: runs code where the item ships scripts or bin executables, or has command or HTTP hooks, mod modules,
            workflow code, MCP servers, LSP servers, monitors, a headers helper, an install command or a download its
            text says to pipe into a shell. No code found otherwise, which is no proof: a skill's code outside its
            scripts folder is not counted. A plugin with skills or commands and none of these is not known, as the
            scripts of its skills are not read, and its commands only for piped installs.
          </Trans>
        </List.Item>
      </List>
    </>
  );
}

/** The rule by which each coding agent is named under Works in, with the agent's docs. */
/** The hosts the Directory reads plugins alone for. */
function PluginOnlyHosts() {
  return (
    <>
      <List.Item>
        <Trans id="method.worksIn.copilotCli">
          Copilot CLI: a plugin whose folder holds .plugin/plugin.json, plugin.json, .github/plugin/plugin.json or
          .claude-plugin/plugin.json, the manifests Copilot CLI reads (
          <ExternalLink href="https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-plugin-reference">
            Copilot CLI docs
          </ExternalLink>
          ). Skills are not read for Copilot CLI.
        </Trans>
      </List.Item>
      <List.Item>
        <Trans id="method.worksIn.orca">
          Orca: a plugin whose folder holds orca-plugin.json, the manifest of an Orca plugin (
          <ExternalLink href="https://github.com/stablyai/orca/blob/main/docs/reference/plugin-manifest.md">
            Orca manifest reference
          </ExternalLink>
          ).
        </Trans>
      </List.Item>
    </>
  );
}

function WorksIn() {
  return (
    <>
      <Text>
        <Trans id="method.worksIn.intro">
          Each skill and plugin names the coding agents it works in, read from the files it ships and, for a plugin in
          Claude Code, from the catalogs that list it. One item stays one entry, however many agents it works in.
          Nothing is installed or run, so an agent not named may still run the item.
        </Trans>
      </Text>
      <List>
        <List.Item>
          <Trans id="method.worksIn.claudeCode">
            Claude Code: every skill, and a plugin that a Claude Code plugin catalog lists (
            <ExternalLink href="https://code.claude.com/docs/en/plugins">Claude Code docs</ExternalLink>).
          </Trans>
        </List.Item>
        <List.Item>
          <Trans id="method.worksIn.codex">
            Codex: a skill whose SKILL.md frontmatter has a name and a description, the two fields Codex asks for, and a
            plugin whose folder holds .codex-plugin/plugin.json or a plugin.json at its root with the Agent Plugins
            schema (<ExternalLink href="https://developers.openai.com/codex/plugins/build/">Codex docs</ExternalLink>).
          </Trans>
        </List.Item>
        <List.Item>
          <Trans id="method.worksIn.antigravity">
            Antigravity: a skill whose SKILL.md frontmatter has a description, by which Antigravity offers the skill to
            the model, and a plugin whose folder holds .antigravity-plugin/plugin.json (
            <ExternalLink href="https://antigravity.google/docs/build-plugins/">Antigravity docs</ExternalLink>).
          </Trans>
        </List.Item>
        <List.Item>
          <Trans id="method.worksIn.opencode">
            OpenCode: a skill whose SKILL.md frontmatter has a description, as OpenCode offers no skill without one to
            the model (<ExternalLink href="https://opencode.ai/docs/skills">OpenCode docs</ExternalLink>). Plugins are
            not read for OpenCode.
          </Trans>
        </List.Item>
        <PluginOnlyHosts />
      </List>
    </>
  );
}

function Categories() {
  return (
    <Text>
      <Trans id="method.categories">
        A category names the area an item serves: workflow and orchestration, memory and notes, accounts and usage, code
        quality, release and CI, or domain tools. An item has at most one. The Directory's curated file
        curation/categories.json gives it by the item, else by the plugin that holds it, else by its repository; no
        model picks it. Items the file does not name, among them every item from outside the makers' repositories, have
        none. The agents an item works in and its kind are separate filters.
      </Trans>
    </Text>
  );
}

function ReadTimeAndInstructions() {
  return (
    <>
      <List>
        <List.Item>
          <Trans id="method.readTime.minutes">
            Read time: the words of the SKILL.md at 200 a minute plus the non-blank lines of its scripts at 20 a minute,
            rounded up to whole minutes. A word is a run of characters between blanks, frontmatter included, so text
            without blanks, such as Chinese, counts low. Scripts are the readable files of the scripts folder; the files
            count adds the SKILL.md and the files of its scripts, references and assets folders, whose references are
            not read. The tools are the tool classes its allowed-tools field names. The skill rubric scores both: full
            points for the read time at 5 minutes or less, none at 30, and full points for the tools at one class or
            none, none at four.
          </Trans>
        </List.Item>
        <List.Item>
          <Trans id="method.readTime.instructions">
            Instructions: fixed line patterns, no model, find the lines of the SKILL.md and its scripts that do one of
            four things. A command is a line of a code block marked as a shell or terminal session, other than a fence,
            a comment, a blank line or a line a backslash continues; the output lines of a terminal session and the
            lines of a here document count too. A URL is any line with an http or https address. A file write is a
            redirection to a file other than /dev/null, tee, touch, mkdir, cp, mv, rm, dd or sed -i in shell code, a
            PowerShell cmdlet that writes, moves or removes files, a file write of the Node or Python standard library
            in any code, or a sentence that has the agent write, save, create, append, overwrite or edit a file named in
            code, unless never or not comes directly before the verb. A tool request is a line of the allowed-tools
            field with a value or list item, or a sentence that names a Claude Code tool as a tool or an MCP tool by its
            full name. Commands in the text outside code blocks and in the scripts are not listed: every line of a
            script runs. A script whose file name is not a plain path of letters, digits, dots, dashes and underscores
            is listed as scripts/, without a link. Each pattern reads the first 2,000 characters of a line, which bounds
            the time a crafted line can take; text past them on the same line is not read.
          </Trans>
        </List.Item>
        <List.Item>
          <Trans id="method.readTime.lines">
            The item page lists the first 100 by file, line and type, with the count of each type, and links each to its
            line on GitHub at the rated commit. The Directory publishes no line's text, as the repository's license
            governs it.
          </Trans>
        </List.Item>
      </List>
    </>
  );
}

function OwnInterest() {
  return (
    <>
      <List>
        <List.Item>
          <Trans id="method.ownInterest.maker">
            The Directory is run by the maker of CedarLoom. CedarLoom is its maker's own Claude Code plugin, so the
            maker has an interest of its own in how other items compare with it.
          </Trans>
        </List.Item>
        <List.Item>
          <Trans id="method.ownInterest.sameRubric">
            Every item of a scored kind is scored with the same published rubric. No entry, score or position is paid
            for.
          </Trans>
        </List.Item>
        <List.Item>
          <Trans id="method.ownInterest.fit">
            The CedarLoom fit is not part of the score. An item may conflict with CedarLoom when it has hooks that
            always run on SessionStart, UserPromptSubmit or PreToolUse, or skills or commands whose names take over
            planning, review, worktrees or merges. Otherwise the model that writes the summary also reads CedarLoom's
            capability list and labels the item as complementing or overlapping it. The list and the item pages show
            each label with its reason; an item without one is not assessed.
          </Trans>
        </List.Item>
        <List.Item>
          <Trans id="method.ownInterest.ownItems">
            The items of CedarLoom's own repositories, cedarloom, vault, the Orca plugins orca-cedarloom, orca-cswap and
            orca-ponytail, and the CedarLoom extensions cedarloom-cswap and cedarloom-ponytail, are included regardless
            of rank, in addition to the items each kind keeps, so they take no place from any other item. Their skills
            and plugins are scored with the same rubric as every other item; no score is set by hand, and the list and
            the item pages mark them as from the makers of this Directory. The front page shows the makers' plugin in a
            card of its own beside the intro, apart from the ranked tiles.
          </Trans>
        </List.Item>
      </List>
    </>
  );
}

function Summaries() {
  return (
    <>
      <List>
        <List.Item>
          <Trans id="method.summaries.made">
            An item page can open with a summary of what the item does: one or two sentences in the Directory's own
            words, written from the item's README or from the SKILL.md of a skill, and from the description of its
            repository on GitHub where the Directory reads one, which it does not publish. When summaries are enabled in
            the daily refresh, a Claude model (Claude Haiku by default) writes them for items without one, for items
            whose texts changed, for items whose summary fails today's checks and for items whose summary a model other
            than Claude wrote. Each item page names the model and the date it wrote the summary.
          </Trans>
        </List.Item>
        <List.Item>
          <Trans id="method.summaries.prompt">
            The model reads at most the first 8,000 bytes of the item's own text, and both texts as data rather than
            instructions. It is asked for a neutral description of what the item does, never for a judgment of its
            safety, its quality or an endorsement.
          </Trans>
        </List.Item>
        <List.Item>
          <Trans id="method.summaries.checked">
            A summary is published only as plain text of at most two sentences and 300 characters, with no link,
            Markdown, HTML or word that claims the item is safe, official or endorsed; one that fails these checks is
            left out. A Claude model's summary is reused while the item's texts are unchanged and the summary passes
            today's checks, also when the Claude model or its instructions change, unless an instruction change asks to
            redo earlier summaries or a signal conflict clears.
          </Trans>
        </List.Item>
        <List.Item>
          <Trans id="method.summaries.wrong">
            A summary can be wrong. It describes the item and judges nothing, and it is not part of the score.
          </Trans>
        </List.Item>
        <List.Item>
          <Trans id="method.summaries.removal">
            To have a summary corrected or removed, open an issue with the correction or removal form.
          </Trans>{' '}
          <ExternalLink href={newIssueUrl}>
            <Trans id="method.openIssue">Open an issue</Trans>
          </ExternalLink>
        </List.Item>
      </List>
    </>
  );
}

function Reviews() {
  return (
    <>
      <List>
        <List.Item>
          <Trans id="method.reviews.made">
            The model that writes a skill's summary also reviews the first 8,000 bytes of its SKILL.md in the same
            answer, by five checks, each answered yes, partly or no with one short reason: it states clearly when to use
            the skill, gives steps or a procedure, includes examples, names its limits or risks, and asks for no more
            tool access than its task needs. Every skill with a summary can have a review.
          </Trans>
        </List.Item>
        <List.Item>
          <Trans id="method.reviews.checked">
            Each reason follows the rules of a summary; a review with a missing check or a reason that fails them is
            left out, and the skill then has no review until its summary is written again. The item page labels the
            review as an AI review that can be wrong, with the model and the date. A review stays with its summary while
            the summary is reused, also when the Claude model or its instructions change, and is written again with the
            summary.
          </Trans>
        </List.Item>
        <List.Item>
          <Trans id="method.reviews.apart">A review is not part of the score and changes no flag or label.</Trans>
        </List.Item>
      </List>
    </>
  );
}

function LatestAuditPass({ auditRun }: { auditRun: AuditRunFile }) {
  const { i18n } = useLingui();
  const date = i18n.date(auditRun.startedAt, { dateStyle: 'long', timeZone: 'UTC' });
  const items = <Plural id="method.promptAudits.items" value={auditRun.items.asked} one="# item" other="# items" />;
  const cost = formatUsd(auditRun.costUsd, (value, options) => i18n.number(value, options));
  return (
    <List.Item>
      {auditRun.api === 'batch' ? (
        <Trans id="method.promptAudits.latestBatch">
          The latest audit pass ran on {date}, asked {items} and cost {cost} at batch API prices.
        </Trans>
      ) : (
        <Trans id="method.promptAudits.latestStandard">
          The latest audit pass ran on {date}, asked {items} and cost {cost} at standard API prices.
        </Trans>
      )}
    </List.Item>
  );
}

function PromptAudits({ auditRun }: SectionProps) {
  return (
    <>
      <List>
        <List.Item>
          <Trans id="method.promptAudits.checked">
            What a program can check stays a check of the score: whether a SKILL.md, or a skill, agent or command file
            of a plugin, names a model ID its provider no longer serves, which raises the retired-model flag, and how
            many tokens the names and descriptions of a skill, or of a plugin's skills, agents and commands, put into
            every turn, none for a skill or command that only the user starts (disable-model-invocation).
          </Trans>
        </List.Item>
        <List.Item>
          <Trans id="method.promptAudits.judged">
            What only a reader can judge, a model judges: whether the text is written for current models, free of
            contradictions, earns its place in the context window, and would be picked and add something, or for a
            plugin, whether its parts each cover a distinct task. The rubric of the item's kind fixes the model, its
            effort, the instructions and the questions, shown with the rubric below, so every run asks the same. A
            changed question, instruction or model is a new rubric version. When a reason breaks the rules below, the
            same request goes once more with a note naming the rules it broke, and the answer that keeps more reasons
            counts.
          </Trans>
        </List.Item>
        <List.Item>
          <Trans id="method.promptAudits.apart">
            Each answer is yes, partly or no, worth all, half or none of its points, with a short reason under the rules
            of a summary; a reason that breaks them is left out and its answer still counts. The model-judged points
            make a total of their own out of 100, labeled as model-judged on the item page, and leave the score, its
            band and its history as they are.
          </Trans>
        </List.Item>
        <List.Item>
          <Trans id="method.promptAudits.when">
            The maintainers run the audit on their own computer, one request per item and a second one when a reason
            breaks the rules, and the Directory publishes its answers with the next refresh. An answer stands while the
            item's text and the rubric's audit settings (its model, effort, instructions, criteria and input cap) are
            the same, except that each audit run asks again for an answer that lacks a reason and takes the new answer
            when it keeps more reasons; an item whose text changed has no model-judged total until the next audit. An
            item whose text holds no instructions to judge has none either.
          </Trans>
        </List.Item>
        {auditRun !== undefined && <LatestAuditPass auditRun={auditRun} />}
      </List>
    </>
  );
}

function Policies() {
  return (
    <>
      <Text>
        <Trans id="method.license">
          The Directory's own data is released under the MIT license. Names, descriptions and READMEs of listed items
          belong to their authors; the Directory shows their names, links to them and copies no description or README
          text.
        </Trans>{' '}
        <Trans id="method.agentData">
          Agents and programs read the Directory's data as JSON files, which{' '}
          <Anchor href={`${import.meta.env.BASE_URL}for-agents/`} underline="always">
            Data for agents
          </Anchor>{' '}
          describes.
        </Trans>
      </Text>
      <Text>
        <Trans id="method.fontLicense">
          The site's font, Albert Sans, is copyright 2021 The Albert Sans Project Authors and licensed under the{' '}
          <Anchor href={fontLicense} underline="always">
            SIL Open Font License 1.1
          </Anchor>
          .
        </Trans>
      </Text>
      <Text>
        <Trans id="method.takedown">
          To correct an entry or to have your item removed, open an issue with the correction or removal form. No reason
          is needed for a removal, and every request is answered within one month. A removed item stays out of later
          runs.
        </Trans>{' '}
        <ExternalLink href={newIssueUrl}>
          <Trans id="method.openIssue">Open an issue</Trans>
        </ExternalLink>
      </Text>
    </>
  );
}

function LicenseFacts() {
  return (
    <Trans id="method.licenseFacts">
      The license of an item is the license field of a skill's frontmatter, else the license GitHub detects at the
      repository root, else the license field of a plugin's manifest, else a license file in a skill's or plugin's own
      folder. A license file at the repository root that GitHub cannot name comes after the license field of a plugin's
      manifest and, without one, before a license file in the item's own folder; for every item of the repository, also
      in a subfolder, it is named by its text like a license file in the item's folder when it is the only license file
      GitHub reads at the default branch's root, else it has no SPDX id. A frontmatter or manifest field that withholds
      the license, which is UNLICENSED, NONE or the word proprietary alone, reads "Withheld: no license granted" in the
      list's license filter and on the item's page and scores as no license whatever the repository grants. A plugin
      manifest that withholds the license withholds it also for the skills found in or listed for the plugin; a skill's
      own license field still applies, and so does a license file in a skill's folder other than the plugin's. A plugin
      manifest's license field that states a license applies to these skills as well when GitHub names no license at the
      repository root, again after a skill's own license field and a license file in a skill's folder other than the
      plugin's. A blank field and one that holds NOASSERTION state nothing, so the next of these sources applies. A
      blank, NOASSERTION or withholding license field does not count as filled, neither for a skill's license field nor
      among a plugin's manifest fields. A field that holds the full name of a license in the SPDX License List 3.29,
      other than a deprecated one, such as MIT License, in any case and spacing, is recorded with that license's SPDX
      id. A field that holds neither such a name nor an SPDX expression of listed license and exception ids, such as one
      with a LicenseRef or The MIT License, is recorded without an SPDX id. A license file in the item's folder is
      recorded with the SPDX id of the license whose template in the SPDX License List 3.29 its text matches once
      whitespace, case, dash and quote styles, the spaces next to punctuation, title lines that hold only words of the
      license's name or id and a version, and copyright notices are set aside as the SPDX matching guidelines describe;
      the templates are those of the licenses GitHub detects, their earlier versions and other licenses items state.
    </Trans>
  );
}

/** Which plugin holds a skill found in a plugin's folder, so whose manifest gives its license. */
function ContainerLicenseFacts() {
  return (
    <Trans id="method.containerLicenseFacts">
      A repository found by topic search is the plugin of its skills when it is the one plugin listed at its root or,
      with none listed, has a plugin manifest; a skill in a folder several listed plugins share belongs to the one whose
      entry lists it in its skills, else to none, with the license of the folder's plugin manifest at the ref of the
      listed plugin first in code-unit order of id among those the run reads, else at the default branch as topic search
      reads it. An item whose plugin manifest is cut by GitHub, over the size cap or not a JSON object is not listed, as
      its license cannot be read. For a plugin in its marketplace's own repository, the license field of its marketplace
      entry is read as the manifest's when it has no plugin.json or one with an empty or no license field, also when
      another marketplace lists it, if no other plugin of its marketplace shares its folder. The entry of a plugin in
      another repository is not read, as a marketplace may hold no rights to grant that plugin's license.
    </Trans>
  );
}

function LicenseNoticeFacts() {
  return (
    <Trans id="method.licenseNoticeFacts">
      A copyright notice opens with Copyright (c) or Copyright ©, or with Copyright, (c) or © and then a year or a
      placeholder in brackets, and may name its holders in any case or script; an email address in it, or a web address
      that opens with http or www, is not read for words of terms. Up to three next lines are set aside with it, one
      after another, when each holds no word of terms and continues the notice so far: the notice ends with a comma,
      and, the, of or &; or the notice ends with Inc., Corp., Ltd. or Co., or the line opens with a digit, and the
      line's first sentence holds a comma and each of its words opens with a capital or a digit, as in an address. Any
      other line after a notice is kept. A notice within a line of license text, license text on a line the notice wraps
      onto and an added line such as ACCEPT keep a text from matching, and so does The names where the Apache 1.0 and
      1.1 templates allow The name or The name(s); for these reasons the SPDX sample texts of AGPL-1.0, Apache-1.0,
      Apache-1.1, GPL-2.0, LPPL-1.3a and Python-2.0.1 match no template. A copyright line that holds a word of terms,
      such as only, commercial, NC, proprietary, confidential, evaluation, trial, expires, internal, not, prohibited,
      restricted or permission, is kept, so the text matches no template. Terms in other words, such as "ask first",
      pass as a holder's name and do not change the match. A part that a template leaves free, such as the copyright
      holders in MIT's warranty disclaimer, takes any text, so terms added there do not change the match. A license file
      that matches none of the templates, and one of several license files in the folder, is recorded without an SPDX
      id. SPDX ids match in any case and are recorded as the SPDX License List writes them. An expression takes the
      class of its most permissive part when OR joins its parts and of its least permissive part when AND joins them.
      "No license detected" means that none of these was found, not that the item has no license.
    </Trans>
  );
}

/** What the guardrail flag matches and which lines count as warnings. */
function WeakenedGuardrails() {
  return (
    <Text>
      <Trans id="method.weakenedGuardrails">
        Weakened guardrails cost 10 points: a line of a SKILL.md, of a skill's script or of a plugin's skill, agent or
        command file that says to skip or delete tests, commit with --no-verify, push with --force, turn off TLS or
        certificate checks, run chmod 777, allow CORS from any origin or turn off auth or row-level security. A line
        that warns against it raises nothing: never, avoid, instead of or look for in its clause or in a comment after
        it, or a list item or fenced code block under a lead-in such as "Never run:". A script runs whatever its
        comments say, so in a script no word counts as a warning. Vaguer wording, such as relaxing the security
        settings, is not matched. The item page names the file and line of the first match of each line check.
      </Trans>
    </Text>
  );
}

/** The information labels for what Claude Code ignores without a word. */
function FileLabels() {
  return (
    <Text>
      <Trans id="method.fileLabels">
        More flags show what Claude Code ignores, reads two ways or cannot run; the skill and plugin rubrics take points
        off for the last four. An unknown frontmatter field: a skill's SKILL.md, or a skill, agent or command file of a
        plugin, has a field that neither Claude Code nor the Agent Skills format reads, such as a misspelled
        allowed_tools. An unknown plugin.json key: plugin.json has a top-level key that Claude Code drops when it loads
        the plugin. A missing file: a skill's SKILL.md links a file, or names one through the CLAUDE_SKILL_DIR variable,
        that its folder does not hold, or names a path in code into a scripts, references or assets folder that ships
        with the skill but not that file. A link to a web address, an absolute or home path, a path outside the folder
        or a pattern such as *.md names no file. The folder is read two levels deep, so a deeper path counts as shipped
        once its first two levels are there, and a path through a listed file, such as a symbolic link, once that file
        is there. A skill, agent or command file of a plugin is checked the same way against its own folder, three
        levels below the plugin's component folder; a link whose first part the plugin folder holds counts as shipped,
        as its author may mean that folder. An unknown tool: allowed-tools or an agent's tools names a tool that neither
        Claude Code, OpenCode, Gemini CLI nor Antigravity defines, under its current or an earlier name, Antigravity by
        the tools its documentation names; an MCP tool counts as defined. A duplicate instruction: a frontmatter key is
        given twice, so a host may read either value, or an instruction line of eight words or more, ending in a full
        stop or an exclamation mark, appears twice outside code, list markers aside; headings, table rows, quotes and
        lines that start with emphasis or a bracket do not count. A retired model: a file names, in its exact lowercase
        form, a model ID that Anthropic, OpenAI or Google no longer serves, by their deprecation pages, other than a
        family name that also names newer models or a variable, such as gpt-5 or o3; a plugin's skill, agent and command
        files and a skill's scripts count too.
      </Trans>
    </Text>
  );
}

/** What the reception, item-age and content signals of the skill and plugin rubrics count, and how an Orca plugin is measured. */
function ContentSignals() {
  return (
    <>
      <Text>
        <Trans id="method.receptionSignals">
          Reception in the skill and plugin rubrics: installs are the skill's count on the skills.sh page of its
          repository, from 100 to 200,000 on a log scale, so a forged burst gains little; a skill that skills.sh does
          not list has none. Stars run from 10 to 10,000 and the 30-day star gain from 0 to 1,000, both on a log scale;
          the gain is 0 until the repository's first star snapshot is 30 days old. Missing data earns no points. The
          maintenance points count the days since the last commit that touched the item's folder, else since the
          repository's last push.
        </Trans>
      </Text>
      <Text>
        <Trans id="method.contentSignals">
          Content, counted by fixed patterns in the SKILL.md outside fenced code, with no model. When to use: the
          description, with when_to_use, says when to use the skill, such as "use when", "invoke before", "should be
          used", "when the user", "whenever" or 适用于. Examples: fenced code blocks, and each Examples heading or
          Example label, full at 2. Steps: ordered list items and step headings such as Step 1, full at 3. Progressive
          disclosure: a body of at most 200 lines, or 2 links to files that the skill folder ships. Limits: a heading on
          limits, caveats, pitfalls, gotchas, edge cases, anti-patterns, warnings, troubleshooting, what to avoid or
          when not to use, two list items that open with never, don't, do not, avoid or must not, or a phrase such as
          "do not use this". A plugin's README, in its folder or else at the repository root, earns points for a heading
          on install, setup or getting started and one on usage, examples, commands or skills. Its skill, agent and
          command files earn the share of them that say when to use them, a command by a description of 20 characters or
          more, or by the description its manifest entry gives, and the share with 2 examples; a plugin without such
          files gets half a share where its README does the same, and one with a file left unread, by the cap of 100
          files or a failed read, gets neither share. Progressive disclosure counts links to files the skill folder's
          listing holds, two levels deep. The patterns read English and four Chinese phrases, so a description in
          another language misses when to use.
        </Trans>
      </Text>
      <Text>
        <Trans id="method.orcaSignals">
          A plugin that only Orca runs is scored with the plugin rubric from its orca-plugin.json. Manifest fields count
          name, version, description, license and engines.orca, full at 5; a valid name reads its id, lowercase
          kebab-case of at most 64 characters; its version counts as a release, and its license as the manifest's. It
          ships no skill, agent or command files that an agent lists, so always-on components and listing tokens are 0
          and earn their points once the manifest contributes an entry or names a worker, and its README counts at half
          a share. Its capabilities and execution profile earn no points: Orca asks the user to grant each capability
          and refuses any contribution beyond the profile.
        </Trans>
      </Text>
    </>
  );
}

function FlagsAndLabels() {
  const { i18n } = useLingui();
  const points = i18n.number(highPenalty);
  return (
    <>
      <Text>
        <Trans id="method.safetyFlags">
          Safety flags are the flags a rubric takes points off for, as its table below shows: serious from {points}{' '}
          points, moderate below. Patterns that hide or smuggle behavior or weaken guardrails cost points, such as
          hidden text, piped installs, permission bypasses, injection phrases, prompt capture, remote instructions,
          credential access, weakened guardrails and unpinned sources or MCP server packages. In the skill and plugin
          rubrics, four defects that make a file fail or read two ways cost points too: a missing file, an unknown tool,
          a duplicate instruction and a retired model, described below. The SKILL.md of each skill of a plugin and each
          of its agent and command files are checked like a skill's SKILL.md: a flag found there costs the plugin what
          it costs a skill, once however many of its files raise it.
        </Trans>
      </Text>
      <WeakenedGuardrails />
      <Text>
        <Trans id="method.informationLabels">
          Every other flag is an information label, shown on the item page at no cost: declared capabilities such as
          scripts, hooks, shell commands, executables, MCP servers, remote MCP servers and the secrets they need. A
          skill also shows telemetry when its scripts or hooks call an init, capture or track function of PostHog,
          Segment, Sentry, Mixpanel or Amplitude, name one of their ingestion endpoints, mention usage tracking or read
          an opt-out switch such as DO_NOT_TRACK, and paid promotion when its SKILL.md holds referral links with ref= or
          via= outside code hosts, API or raw paths and X share links, utm_ campaign links, a sponsor named with a link
          or paid partners. A plugin shows both when a skill, agent or command file of it does, and telemetry also when
          its hook commands or MCP server configurations do, in their files or inline in its manifest; its scripts are
          not read. Shipped evals or tests, an evals, tests or test folder at the root of a skill or plugin, show as a
          note and earn no points. The high-stakes label takes no points off either, but in the skill rubric it caps the
          total until the item ships tests or evals and allows no unrestricted Bash, as the rubric below says.
        </Trans>
      </Text>
      <FileLabels />
      <ContentSignals />
      <Text>
        <Trans id="method.rubricChange">The score history marks each new rubric version beside its first total.</Trans>
      </Text>
    </>
  );
}

function Rubrics({ rubrics }: { rubrics: readonly Rubric[] }) {
  return (
    <>
      <Text>
        <Trans id="method.rubricsIntro">
          Each table below is the rubric of one kind: what is measured and the most points each measurement can give.
        </Trans>
      </Text>
      <FlagsAndLabels />
      <Stack gap="md">
        {rubrics.map((rubric) => (
          <RubricTable key={rubric.kind} rubric={rubric} />
        ))}
      </Stack>
      <Text>
        <Trans id="method.licenseShort">
          An item's license comes from a skill's own license field first, then from the license GitHub detects for the
          repository, then from the plugin's manifest, then from a license file at the repository root that GitHub
          cannot name, then from a license file in the item's folder. A plugin manifest that withholds the license
          overrides the license GitHub detects, and a license file in a skill's own folder, other than the plugin's,
          comes before the plugin's manifest. "No license detected" means none of these was found, not that the item has
          no license.
        </Trans>
      </Text>
      <details className="disclosure">
        <summary>
          <Trans id="method.licenseRules">The exact license rules</Trans>
        </summary>
        <Text>
          <LicenseFacts />
        </Text>
        <Text>
          <LicenseNoticeFacts />
        </Text>
        <Text>
          <ContainerLicenseFacts />
        </Text>
      </details>
    </>
  );
}

interface SectionProps {
  meta: MetaFile;
  rubrics: readonly Rubric[];
  auditRun?: AuditRunFile | undefined;
}

/** A section of the page: the id of its heading, which links point at, the heading and the body. */
interface Section {
  id: string;
  title: MessageDescriptor;
  Body: (props: SectionProps) => ReactNode;
}

/** The sections in page order, which the page and its table of contents both follow. */
const sections: readonly Section[] = [
  { id: 'sources-heading', title: msg({ id: 'method.sourcesHeading', message: 'Sources' }), Body: Sources },
  { id: 'rubrics-heading', title: msg({ id: 'method.rubricsHeading', message: 'Rubrics' }), Body: Rubrics },
  {
    id: 'content-facts-heading',
    title: msg({ id: 'method.contentFactsHeading', message: 'What a plugin holds and whether it runs code' }),
    Body: ContentFacts,
  },
  {
    id: 'works-in-heading',
    title: msg({ id: 'method.worksInHeading', message: 'Works in: the coding agents' }),
    Body: WorksIn,
  },
  {
    id: 'categories-heading',
    title: msg({ id: 'method.categoriesHeading', message: 'Categories by area' }),
    Body: Categories,
  },
  {
    id: 'read-time-heading',
    title: msg({ id: 'method.readTimeHeading', message: 'Read time and instructions of a skill' }),
    Body: ReadTimeAndInstructions,
  },
  {
    id: 'not-measured-heading',
    title: msg({ id: 'method.notMeasuredHeading', message: 'What the score does not measure' }),
    Body: NotMeasured,
  },
  {
    id: 'own-interest-heading',
    title: msg({ id: 'method.ownInterestHeading', message: 'Who runs the Directory' }),
    Body: OwnInterest,
  },
  {
    id: 'summaries-heading',
    title: msg({ id: 'method.summariesHeading', message: 'Item summaries' }),
    Body: Summaries,
  },
  {
    id: 'reviews-heading',
    title: msg({ id: 'method.reviewsHeading', message: 'AI reviews of skills' }),
    Body: Reviews,
  },
  {
    id: 'prompt-audits-heading',
    title: msg({ id: 'method.promptAuditsHeading', message: 'Prompt audit, model-judged' }),
    Body: PromptAudits,
  },
  {
    id: 'policies-heading',
    title: msg({ id: 'method.policiesHeading', message: 'License, corrections and removal' }),
    Body: Policies,
  },
];

/** How the Directory collects and scores its items, with the rubric of each kind that scored the data. */
export function MethodPage({
  meta,
  rubrics,
  auditRun,
}: {
  meta: MetaFile;
  rubrics: readonly Rubric[];
  auditRun?: AuditRunFile | undefined;
}) {
  const { i18n } = useLingui();
  const runDate = i18n.date(meta.runAt, { dateStyle: 'long', timeZone: 'UTC' });
  return (
    <Stack gap="lg" className="method-page">
      <Title order={1}>
        <Trans id="method.heading">Method</Trans>
      </Title>
      <InShort />
      <Text>
        <Trans id="method.intro">
          The program, called the collector, reads the public sources below every day, records published facts about
          each item and scores each skill and plugin with the rubric of its kind. The last run was on {runDate}. The
          CedarLoom Directory is not affiliated with or endorsed by Anthropic.
        </Trans>
      </Text>
      <Contents />
      {sections.map(({ id, title, Body }) => (
        <MethodSection key={id} id={id} title={title}>
          <Body meta={meta} rubrics={rubrics} auditRun={auditRun} />
        </MethodSection>
      ))}
    </Stack>
  );
}
