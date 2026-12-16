import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Command, CommanderError, InvalidArgumentError, Option } from '@commander-js/extra-typings';
import { categoriesFile, correctionsFile, exclusionsFile, itemId, summaryModel, v1Kind } from '@directory/contracts';
import { ZodError } from 'zod';
import { systemClock } from './clock.ts';
import { collect, summaryLine } from './collect.ts';
import { commitDataFolder } from './data-commit.ts';
import { readDataFile, readDataFolder, updateDataFolder, writeDataFolder } from './data-folder.ts';
import { auditProviders, auditSettings, saveAudits } from './audit-folder.ts';
import { latestAuditRun, parseAudits } from './audits.ts';
import {
  ExclusionsKeyError,
  exclusionEntry,
  exclusionsKeyVariable,
  nameWordValue,
  parseExclusions,
} from './exclusions.ts';
import { gitHubHeaders } from './github-contents.ts';
import { graphQlErrorAnswer } from './github-graphql.ts';
import { createHttpClient, RequestError } from './http-client.ts';
import type { SummarySettings } from './item-summaries.ts';
import { publication } from './publication.ts';
import { readRubricFiles } from './rubric-files.ts';
import { runReport } from './run-report.ts';
import { skillsShHeaders } from './skills-sh.ts';
import { sourceAdapters } from './sources.ts';
import { summaryModelFor, UnknownSummaryModelError } from './summary-model.ts';
import { topics } from './topic-search.ts';
import { checkRun } from './validation.ts';

const defaultExclusions = fileURLToPath(new URL('../../../curation/exclusions.json', import.meta.url));
const defaultAudits = fileURLToPath(new URL('../../../audits', import.meta.url));
const correctionsPath = fileURLToPath(new URL('../../../curation/corrections.json', import.meta.url));
const categoriesPath = fileURLToPath(new URL('../../../curation/categories.json', import.meta.url));
const rubricsFolder = fileURLToPath(new URL('../../../rubrics', import.meta.url));
const dataLicense = fileURLToPath(new URL('../../../LICENSE', import.meta.url));
// A hard cap under the 1,000 requests per hour of the workflow token.
const requestCap = 800;
// GitHub's secondary limit allows 900 REST points per minute; one request per second stays far below it.
const requestIntervalMs = 1000;
// GitHub ends an API request after 10 seconds: https://docs.github.com/en/rest/using-the-rest-api/troubleshooting-the-rest-api#timeouts
const requestTimeoutMs = 30_000;
// The retry waits of each client in a run, so rate limits cannot hold the collect job until its timeout.
const maxTotalDelayMs = 10 * 60_000;
// Three boards and one page per skill repository of a run, with headroom for retries.
const skillsShRequestCap = 2500;
// The cheapest current Claude model: https://platform.claude.com/docs/en/about-claude/pricing
const defaultSummaryModel = 'claude-haiku-5-5';
// More than every item a run lists, so a change of the prompt redoes all summaries in one run.
const defaultSummaryCalls = 3000;
// Half of the collect job's 120 minutes: the sources take about 20, a call started before the budget ends up to 5 with
// its retries, and validate and the upload a few, which leaves a margin of more than half an hour.
const defaultSummaryMinutes = 60;

/** sysexits codes: usage 64, bad data 65, missing input 66, internal error 70; 1 when a source stopped the run. */
function exitCode(error: unknown): number {
  if (error instanceof CommanderError) return error.exitCode === 0 ? 0 : 64;
  if (error instanceof ExclusionsKeyError) return 64;
  if (error instanceof ZodError || error instanceof SyntaxError) return 65;
  if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return 66;
  return error instanceof RequestError ? 1 : 70;
}

const log = (line: string) => console.error(line);

/** The pacing and retries of each client of a collect run. */
const clientLimits = {
  fetch,
  clock: systemClock,
  intervalMs: requestIntervalMs,
  maxRetries: 3,
  maxDelayMs: 5 * 60_000,
  maxTotalDelayMs,
  timeoutMs: requestTimeoutMs,
  log,
};

const exclusionsKey = () => process.env[exclusionsKeyVariable] ?? '';

async function readExclusions(file: string) {
  return parseExclusions(await readFile(file, 'utf8'), exclusionsKey());
}

async function readCategories() {
  return categoriesFile.parse(JSON.parse(await readFile(categoriesPath, 'utf8'))).categories;
}

async function readReport(file: string) {
  return runReport.parse(JSON.parse(await readFile(file, 'utf8')));
}

/** An environment variable; an empty value, as a workflow sets for an unset variable, counts as unset. */
function setting(name: string): string | undefined {
  return (process.env[name] ?? '') || undefined;
}

/**
 * The summary step as the environment sets it: `SUMMARY_MODEL` names the Claude model, asked with `ANTHROPIC_API_KEY`,
 * `SUMMARY_MAX_CALLS` caps the items sent to the model in one run, each with up to two retries, and
 * `SUMMARY_MAX_MINUTES` the minutes after which the step starts no request.
 */
function summarySettings(): SummarySettings {
  const model = setting('SUMMARY_MODEL') ?? defaultSummaryModel;
  if (!summaryModel.safeParse(model).success) program.error('collect: SUMMARY_MODEL is no model id');
  const calls = setting('SUMMARY_MAX_CALLS') ?? String(defaultSummaryCalls);
  if (!/^\d{1,4}$/.test(calls)) program.error('collect: SUMMARY_MAX_CALLS is no count from 0 to 9999');
  const minutes = setting('SUMMARY_MAX_MINUTES') ?? String(defaultSummaryMinutes);
  if (!/^\d{1,4}$/.test(minutes)) program.error('collect: SUMMARY_MAX_MINUTES is no count from 0 to 9999');
  let generate: SummarySettings['generate'];
  try {
    generate = summaryModelFor({ model, env: process.env, fetch, clock: systemClock, log });
  } catch (error) {
    if (error instanceof UnknownSummaryModelError) program.error(error.message);
    throw error;
  }
  return {
    generate,
    model,
    maxCalls: Number(calls),
    maxMinutes: Number(minutes),
    now: () => systemClock.now(),
  };
}

/** An id or `name:<word>` as given, untrimmed: a trailing newline or an address would hash to an entry that matches nothing. */
function exclusionValue(value: string, previous: readonly string[] = []): string[] {
  const word = /^name:([a-z0-9]+)$/.exec(value)?.[1];
  if (word === undefined && !itemId.safeParse(value).success) {
    throw new InvalidArgumentError('not an item id or name:<word>');
  }
  return [...previous, word === undefined ? value : nameWordValue(word)];
}

/**
 * Adds the kinds of one `--allow-removals` value, a comma list, to those of the earlier ones; a kind the Directory no
 * longer writes records of too, whose published items a run removes.
 */
function allowedKinds(value: string, previous: readonly string[]): string[] {
  return [
    ...previous,
    ...value.split(',').map((part) => {
      const parsed = v1Kind.safeParse(part.trim());
      if (!parsed.success) throw new InvalidArgumentError(`not a kind; one of ${v1Kind.options.join(', ')}`);
      return parsed.data;
    }),
  ];
}

const program = new Command()
  .name('refresh')
  .description('The steps of the scheduled refresh: collect, validate and publish; and the hashes of new exclusions.')
  .exitOverride();

program
  .command('add-exclusion')
  .description(
    `Adds the hash of each value under ${exclusionsKeyVariable} to curation/exclusions.json, with the keyCheck of the key.`,
  )
  // Copied, not composed: ids escape `_`, `.` and `/` in owner, repository and path, as `_5f`, `_2e` and `_2f`.
  .argument(
    '<values...>',
    'the id of an owner (gh.<owner>), repository, container or item exactly as its record holds it, or name:<word> for skills whose name holds the lowercase word',
    exclusionValue,
  )
  .option('--exclusions <file>', 'the exclusions file to add the hashes to', defaultExclusions)
  .action(async (values, { exclusions }) => {
    const text = await readFile(exclusions, 'utf8');
    // The key checks of collect and publish: under another key the hashes would match nothing.
    parseExclusions(text, exclusionsKey());
    const { hashes } = exclusionsFile.parse(JSON.parse(text));
    const added = values.map((value) => exclusionEntry(value, exclusionsKey()));
    const file = {
      schemaVersion: 3,
      keyCheck: added[0]?.keyCheck,
      hashes: [...new Set([...hashes, ...added.flatMap((entry) => entry.hashes)])],
    };
    await writeFile(exclusions, `${JSON.stringify(exclusionsFile.parse(file), null, 2)}\n`);
  });

program
  .command('collect')
  .description('Reads the sources, skills.sh and GitHub, builds the records of every kind and prints the run report.')
  .option('--dry-run', 'print the run report as JSON and write nothing')
  .option('--out <folder>', 'writes every data file of the run into this folder')
  .option(
    '--previous <folder>',
    'the published data folder: the run keeps unchanged bytes and previously published live skills',
  )
  .option(
    '--summaries-from <folder>',
    "another run's data folder, such as the candidate of a failed refresh: its summaries, fits, reviews and dropped answers stand where --previous has none for the same texts and prompt",
  )
  .option('--exclusions <file>', 'the exclusions file', defaultExclusions)
  .option('--audits <folder>', "the model's judgments of item texts, by kind and id", defaultAudits)
  .addOption(
    new Option(
      '--audit [provider]',
      "asks for the audit of each text without a current one in --audits, and writes that folder: anthropic-batch (the default) sends one Message Batch with the Anthropic SDK's default credentials, claude-cli asks the local Claude Code on the user's own subscription",
    )
      .choices(auditProviders)
      .preset('anthropic-batch'),
  )
  .action(async (options) => {
    const { dryRun, out, previous: previousFolder, summariesFrom: summariesFolder, exclusions, audits } = options;
    if ((dryRun === true) === (out !== undefined)) program.error('collect: pass either --dry-run or --out <folder>');
    // Without the published folder, every score history and popularity file would start over.
    if (out !== undefined && previousFolder === undefined) program.error('collect: --out needs --previous <folder>');
    const token = process.env['GITHUB_TOKEN'] ?? '';
    // GitHub's GraphQL API refuses anonymous requests.
    if (token === '') program.error('collect: set GITHUB_TOKEN');
    const summaries = summarySettings();
    const excluded = await readExclusions(exclusions);
    const previous = previousFolder === undefined ? new Map<string, string>() : await readDataFolder(previousFolder);
    const summariesFrom = summariesFolder === undefined ? undefined : await readDataFolder(summariesFolder);
    // Four retries of a 5xx wait 75 seconds in all, longer than the bursts of GraphQL server errors refresh runs met.
    const client = createHttpClient({
      ...clientLimits,
      maxRetries: 4,
      headers: gitHubHeaders(token),
      cap: requestCap,
      errorAnswer: graphQlErrorAnswer,
    });
    // skills.sh gets its own client, so the GitHub token never leaves for another host.
    const skillsShClient = createHttpClient({ ...clientLimits, headers: skillsShHeaders, cap: skillsShRequestCap });
    const audit = await auditSettings(options.audit, log);
    const auditFiles = await readDataFolder(audits);
    const { report, files, ...judged } = await collect(client, {
      adapters: sourceAdapters,
      skillsShClient,
      topics,
      excluded,
      categories: await readCategories(),
      previous,
      summariesFrom,
      runAt: new Date(systemClock.now()).toISOString(),
      summaries,
      audits: parseAudits(auditFiles),
      latestAuditRun: latestAuditRun(auditFiles),
      audit,
      log,
    });
    await saveAudits(audits, judged, audit);
    if (out !== undefined) {
      await writeDataFolder(out, files);
      log(`collect: wrote ${files.size} files to ${out}`);
    }
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    log(summaryLine(report));
  });

program
  .command('validate')
  .description(
    'Checks the data files of a run against their contracts and size caps, the published items and the rubric lock.',
  )
  .requiredOption('--candidate <folder>', 'the data folder `collect --out` wrote')
  .requiredOption('--report <file>', 'the run report `collect` printed')
  .requiredOption('--published <folder>', 'the published data folder of the last run')
  .option(
    '--allow-removals <kinds>',
    'accepts a run that lost every published item, or more than 20 percent and more than 2 of them, in these kinds, for an intended removal; repeatable or a comma list',
    allowedKinds,
    [],
  )
  .action(async ({ candidate, report: reportFile, published, allowRemovals }) => {
    const report = await readReport(reportFile);
    const [candidateFiles, publishedIndex, { rubrics, lock }] = await Promise.all([
      readDataFolder(candidate),
      readDataFile(published, 'index.json'),
      readRubricFiles(rubricsFolder),
    ]);
    const { refused, accepted } = checkRun({
      candidate: candidateFiles,
      reportedItems: report.items,
      publishedIndex,
      allowRemovals: new Set(allowRemovals),
      rubrics,
      lock,
    });
    for (const line of accepted) log(`validate: accepted: ${line}`);
    for (const refusal of refused) log(`validate: refused: ${refusal}`);
    if (refused.length > 0) {
      process.exitCode = 65;
      return;
    }
    log(`validate: ${candidateFiles.size} files hold`);
  });

program
  .command('publish')
  .description(
    'Writes the changed files of a validated run, meta.json, departures.json and LICENSE into the published data folder, removes the files of items that left or are excluded and the kept files past their retention period, and commits them.',
  )
  .requiredOption('--candidate <folder>', 'the data folder of the validated run')
  .requiredOption('--report <file>', 'the run report `collect` printed')
  .requiredOption('--data <folder>', 'the published data folder, inside a git work tree of the data branch')
  .option('--exclusions <file>', 'the exclusions file', defaultExclusions)
  .action(async ({ candidate, report: reportFile, data, exclusions }) => {
    const report = await readReport(reportFile);
    const [candidateFiles, published, excluded, license, corrections] = await Promise.all([
      readDataFolder(candidate),
      readDataFolder(data),
      readExclusions(exclusions),
      readFile(dataLicense, 'utf8'),
      readFile(correctionsPath, 'utf8'),
    ]);
    if (!candidateFiles.has('index.json')) program.error(`publish: ${candidate} holds no index.json`);
    const { files, removed, dated, uncorrected } = publication(candidateFiles, published, report, {
      excluded,
      license,
      corrections: correctionsFile.parse(JSON.parse(corrections)).points,
    });
    for (const point of uncorrected) {
      log(`publish: correction names no history entry: ${point.kind} ${point.id} ${point.date} ${point.total}`);
    }
    await updateDataFolder(data, { files, removed, dated });
    // Also commits what an earlier publish wrote but failed to commit.
    const committed = await commitDataFolder(data, `chore(data): refresh of ${report.runAt}`);
    log(
      `publish: ${files.size} changed files, ${removed.length} removed${committed ? ', committed' : ', nothing to commit'}`,
    );
  });

try {
  await program.parseAsync();
} catch (error) {
  process.exitCode = exitCode(error);
  // Commander has printed its own message; a key error is a setup mistake, so its message is enough.
  if (error instanceof ExclusionsKeyError) console.error(error.message);
  else if (!(error instanceof CommanderError)) console.error(error);
}
