import { itemName, maxComponentNames, pluginRecord, versionLabel } from '@directory/contracts';
import {
  duplicatesInstructions,
  type FolderEntry,
  missingFiles,
  namesRetiredModel,
  readFrontmatter,
  unknownFields,
  unknownManifestKeys,
  unknownTools,
} from '@directory/scoring';
import { z } from 'zod';
import { agentTools } from './agent-analyzer.ts';
import { byCodeUnits } from './code-unit-order.ts';
import {
  type HookEvents,
  handledEvents,
  hookEvents,
  hookFacts,
  hookModules,
  inlineHookEvents,
} from './hook-analyzer.ts';
import { componentLocations, isObject, pluginPath } from './component-locations.ts';
import type { ComponentReads } from './component-reads.ts';
import { ownedSteps } from './fit-signals.ts';
import { joinPath } from './github-location.ts';
import { holdsTests } from './item-files.ts';
import type { InstructionChecks, InstructionFile } from './item-signals.ts';
import { objectsText } from './json-object-spans.ts';
import { jsonText } from './json-text.ts';
import { unpinnedPackage } from './package-pin.ts';
import { type Entry, type Inspection, filePaths, manifestPath, manifestPaths } from './repository-tree.ts';
import { skillToolClasses, textChecks } from './skill-analyzer.ts';
import { configTelemetry, type Flagged, lineFlags, type SkillFile, skillFindings } from './skill-safety.ts';
import { classUnion } from './tool-classes.ts';

const userConfig = z
  .record(z.string(), z.object({ sensitive: z.boolean().optional(), default: z.unknown().optional() }))
  .optional();
// Upstream files carry more keys than these; only the keys a fact needs are read, the rest is stripped.
const manifest = z.object({
  name: z.unknown().optional(),
  version: z.unknown().optional(),
  description: z.unknown().optional(),
  author: z.unknown().optional(),
  repository: z.unknown().optional(),
  homepage: z.unknown().optional(),
  license: z.unknown().optional(),
  hooks: z.unknown().optional(),
  mcpServers: z.unknown().optional(),
  lspServers: z.unknown().optional(),
  // `monitors` is read at the top level and under `experimental`, where newer manifests declare it.
  monitors: z.unknown().optional(),
  experimental: z.unknown().optional(),
  commands: z.unknown().optional(),
  agents: z.unknown().optional(),
  skills: z.unknown().optional(),
  outputStyles: z.unknown().optional(),
  workflows: z.unknown().optional(),
  // `themes` is read at the top level and under `experimental`, like `monitors`.
  themes: z.unknown().optional(),
  userConfig,
  channels: z.array(z.object({ userConfig })).optional(),
  engines: z.unknown().optional(),
  optionalDependencies: z.unknown().optional(),
});
export type PluginManifest = z.infer<typeof manifest>;
const strings = z.record(z.string(), z.string()).optional();
const server = z.object({
  type: z.string().optional(),
  command: z.string().optional(),
  args: z.array(z.string()).optional(),
  url: z.string().optional(),
  env: strings,
  headers: strings,
  headersHelper: z.string().optional(),
});
type Server = z.infer<typeof server>;
const serverMap = z.record(z.string(), server);
const wrappedServers = z.object({ mcpServers: serverMap });
const lspConfig = z.record(z.string(), z.unknown());
const monitorList = z.array(z.unknown());
// `experimental` holds other settings too; a value that is no object holds no monitors or themes.
const experimental = z.object({ monitors: z.unknown().optional(), themes: z.unknown().optional() });

// A Set, so a type such as `constructor` reads no inherited property.
const transports: ReadonlySet<string> = new Set(['stdio', 'http', 'sse'] as const);
const isTransport = (type: string): type is 'stdio' | 'http' | 'sse' => transports.has(type);
// Claude Code runs `headersHelper` as a shell command when it connects to a server of these types.
const helperTransports: ReadonlySet<string> = new Set(['http', 'sse', 'ws']);
// A `${NAME}` without a default, or with an empty one, is set by the user; the path variables and HOME always hold a value.
const userVariable = /\$\{(?!CLAUDE_PLUGIN_|CLAUDE_PROJECT_DIR\b|HOME\b)[A-Za-z_]\w*(?::-)?\}/;
const configReference = /\$\{user_config\.\w+\}/g;
// A default of null or an empty text leaves the value to the user like a missing one.
const noDefault: ReadonlySet<unknown> = new Set([undefined, null, '']);

/**
 * The `${user_config.KEY}` references whose option, of the plugin or of a channel, stores its value as a secret and
 * gives no default, so the user sets it.
 */
function secretReferences({ userConfig: options = {}, channels = [] }: z.infer<typeof manifest>): Set<string> {
  return new Set(
    [options, ...channels.map((channel) => channel.userConfig ?? {})].flatMap((config) =>
      Object.entries(config)
        .filter(([, option]) => option.sensitive === true && noDefault.has(option.default))
        .map(([key]) => `\${user_config.${key}}`),
    ),
  );
}

/** The configurations a manifest value holds inline: the object, or the objects of a list. */
function inline(value: unknown): object[] {
  return (Array.isArray(value) ? value : [value]).filter(isObject);
}

const components = pluginRecord.shape.components.pick({ hooksByEvent: true });

/** The handlers per event the hook record names; more events than the record holds throw a ZodError. */
function hooksByEvent(configs: readonly HookEvents[]): Record<string, number> {
  // A Map, so an event named like an Object property, such as `constructor`, counts from zero.
  const counts = new Map<string, number>();
  for (const config of configs)
    for (const [event, groups] of handledEvents(config))
      counts.set(event, (counts.get(event) ?? 0) + groups.reduce((sum, group) => sum + group.hooks.length, 0));
  return components.parse({ hooksByEvent: Object.fromEntries(counts) }).hooksByEvent;
}

/** Each server by its key. */
function mcpServers(configs: readonly unknown[]): [string, Server][] {
  return configs.flatMap((config) => {
    // With the `mcpServers` key the map is read from it alone, so one malformed server refuses the record.
    const wrapped = typeof config === 'object' && config !== null && 'mcpServers' in config;
    return Object.entries(wrapped ? wrappedServers.parse(config).mcpServers : serverMap.parse(config));
  });
}

function mcpServersByTransport(list: readonly Server[]): Partial<Record<'stdio' | 'http' | 'sse', number>> {
  const counts: Partial<Record<'stdio' | 'http' | 'sse', number>> = {};
  for (const { type = 'stdio' } of list) if (isTransport(type)) counts[type] = (counts[type] ?? 0) + 1;
  return counts;
}

function lspServers(configs: readonly unknown[]): number {
  return configs.reduce<number>((sum, config) => sum + Object.keys(lspConfig.parse(config)).length, 0);
}

/** The monitor objects of the manifest's lists and of the monitor files at its locations. */
function monitors(manifestValues: readonly unknown[], files: readonly unknown[]): number {
  return [...manifestValues, ...files.map((file) => monitorList.parse(file))]
    .flatMap((value) => (Array.isArray(value) ? value : []))
    .filter(isObject).length;
}

const commandEntry = z.object({
  source: z.string().optional(),
  content: z.string().optional(),
  description: z.string().optional().catch(undefined),
});

/** A command map entry gives exactly one of its text or a source file inside the plugin folder. */
function validCommand(entry: unknown): boolean {
  const { source, content } = commandEntry.safeParse(entry).data ?? {};
  return source === undefined ? content !== undefined : content === undefined && pluginPath(source) !== undefined;
}

const unique = (paths: readonly string[]): string[] => [...new Set(paths)];

/**
 * The files with the extension at the locations, at every depth read or, with `direct`, only those directly in a folder,
 * by path relative to the plugin folder; each once, as locations can nest.
 */
function filesAt(reads: ComponentReads, locations: readonly string[], extension: string, direct = false): string[] {
  const files = locations.flatMap((location) =>
    (reads.files.get(location) ?? []).map((file) => ({ file, path: joinPath(location, file) })),
  );
  return unique(
    files
      .filter(({ file, path }) => path.endsWith(extension) && !(direct && file.includes('/')))
      .map(({ path }) => path),
  );
}

/** The skill folders at the locations, a location that holds SKILL.md or else each subfolder that does; each once. */
function skillFolders(reads: ComponentReads, locations: readonly string[]): string[] {
  return unique(
    locations.flatMap((location) => {
      const files = reads.files.get(location) ?? [];
      if (files.includes('SKILL.md')) return [location];
      return files
        .flatMap((file) => /^([^/]+)\/SKILL\.md$/.exec(file)?.[1] ?? [])
        .map((name) => joinPath(location, name));
    }),
  );
}

/** The skill folders, agent files and output style files at a plugin's component locations, relative to its folder. */
export interface ComponentItems {
  skills: string[];
  agents: string[];
  outputStyles: string[];
}

/** The skills, agents and output styles at the component locations the manifest names, read in `reads`. */
export function componentItems(plugin: PluginManifest, reads: ComponentReads): ComponentItems {
  const { folders } = manifestLocations(plugin);
  return {
    skills: skillFolders(reads, folders.skills),
    agents: filesAt(reads, folders.agents, '.md', true),
    outputStyles: filesAt(reads, folders.outputStyles, '.md', true),
  };
}

/** A plugin with SKILL.md at its root, no `skills/` folder and no `skills` key loads as one skill. */
const rootSkill = (plugin: PluginManifest, { root, skills }: Inspection['directories']): boolean =>
  plugin.skills === undefined &&
  skills === undefined &&
  (root?.some((entry) => entry.type === 'blob' && entry.name === skillFile) ?? false);

/** The skill folders of the plugin, its own folder for a plugin that loads as one skill. */
const skillFoldersOf = (plugin: PluginManifest, directories: Inspection['directories'], items: ComponentItems) =>
  rootSkill(plugin, directories) ? [''] : items.skills;

// A README in an agents folder describes the agents: it gives no agent name and names no tools of its own.
const agentFilesOf = (items: ComponentItems) =>
  items.agents.filter((path) => stem(path, '.md').toLowerCase() !== 'readme');

// At 25 files a request, four requests per plugin at most, so a plugin's own size cannot spend the run's request cap.
const maxDocuments = 100;

/**
 * The SKILL.md of each skill, each agent file and each command file of the plugin, by path relative to its folder, to
 * read into `reads`, the first `maxDocuments` of them; a skill or agent file left out leaves the plugin without requested
 * tools, and the text of a file left out goes unchecked.
 */
export function componentDocuments(
  plugin: PluginManifest,
  directories: Inspection['directories'],
  reads: ComponentReads,
): string[] {
  return everyDocument(plugin, directories, reads).slice(0, maxDocuments);
}

function everyDocument(plugin: PluginManifest, directories: Inspection['directories'], reads: ComponentReads) {
  const items = componentItems(plugin, reads);
  return unique([
    ...skillFoldersOf(plugin, directories, items).map((folder) => joinPath(folder, skillFile)),
    ...agentFilesOf(items),
    ...commandFiles(plugin, reads, manifestLocations(plugin).folders.commands),
  ]);
}

/** Whether `reads` holds the text of every skill, agent and command file, none left out by the cap or a failed read. */
function everyDocumentRead(plugin: PluginManifest, directories: Inspection['directories'], reads: ComponentReads) {
  const documents = everyDocument(plugin, directories, reads);
  return documents.length <= maxDocuments && documents.every((path) => reads.texts.has(path));
}

// A component location is listed three levels deep, so a folder below it holds no listed entries.
const listedDepth = 3;

/** The entries one and two levels below `folder` of a location's file paths, as a skill folder's listing has them. */
function entriesBelow(paths: readonly string[], folder: string): FolderEntry[] {
  const entries = new Map<string, string>();
  for (const path of paths) {
    if (folder !== '' && !path.startsWith(`${folder}/`)) continue;
    const parts = (folder === '' ? path : path.slice(folder.length + 1)).split('/');
    for (const depth of [1, 2])
      if (parts.length >= depth) entries.set(parts.slice(0, depth).join('/'), parts.length > depth ? 'tree' : 'blob');
  }
  return [...entries].map(([path, type]) => ({ path, type }));
}

/**
 * Whether a skill, agent or command file links a file that its folder does not ship, by the listing of the component
 * location that holds it; a link deeper than the listing reaches, from a file no listed location holds, or whose first
 * segment the plugin folder holds, as an author may mean that folder, counts as shipped.
 */
function linksMissingFile(
  { path, text, format }: InstructionFile,
  reads: ComponentReads,
  rootNames: ReadonlySet<string>,
): boolean {
  if (format === undefined) return false;
  const location = [...reads.files.keys()]
    .filter((key) => key === '' || path.startsWith(`${key}/`))
    .toSorted((a, b) => b.length - a.length)[0];
  if (location === undefined) return false;
  const relative = location === '' ? path : path.slice(location.length + 1);
  const folder = relative.includes('/') ? relative.slice(0, relative.lastIndexOf('/')) : '';
  const depth = folder === '' ? 0 : folder.split('/').length;
  const entries = entriesBelow(reads.files.get(location) ?? [], folder);
  return missingFiles(text, entries).some((missing) => {
    const parts = missing.split('/');
    return depth + parts.length <= listedDepth && !rootNames.has(parts[0] ?? '');
  });
}

/**
 * The checks of a standalone skill's SKILL.md over each file, after them the telemetry found in the hook and MCP server
 * configurations; a line check finds the first line of the first file that raises its flag, so a flag of several files
 * counts once.
 */
function checkInstructions(
  files: readonly InstructionFile[],
  inConfigs: readonly Flagged[],
  { reads, rootNames }: { reads: ComponentReads; rootNames: ReadonlySet<string> },
): InstructionChecks {
  const checks = files.map(({ text }) => textChecks(text));
  // Without scripts, every finding is in the text given as the SKILL.md.
  const found = [
    ...files.flatMap(({ path, text }) =>
      skillFindings(text, []).map((finding) => Object.assign(finding, { file: path })),
    ),
    ...inConfigs,
  ];
  return {
    hiddenUnicode: checks.some((check) => check.hiddenUnicode),
    pipeToShell: checks.some((check) => check.pipeToShell),
    permissionBypass: checks.some((check) => check.permissionBypass),
    unknownFields: files.some(
      ({ text, format }) => format !== undefined && unknownFields(readFrontmatter(text), format).length > 0,
    ),
    missingFiles: files.some((file) => linksMissingFile(file, reads, rootNames)),
    unknownTools: files.some(
      ({ text, format }) =>
        unknownTools(readFrontmatter(text).fields.get(format === 'agent' ? 'tools' : 'allowed-tools')).length > 0,
    ),
    duplicateInstructions: files.some(({ text }) => duplicatesInstructions(text)),
    retiredModel: files.some(({ text }) => namesRetiredModel(text)),
    findings: lineFlags.flatMap((flag) => found.find((finding) => finding.flag === flag) ?? []),
  };
}

/** The valid commands of an object map, by the plugin path of their source file or the manifest path and their key. */
const commandEntries = (plugin: PluginManifest) =>
  Object.entries(isObject(plugin.commands) ? plugin.commands : {}).flatMap(([key, entry]) => {
    if (!validCommand(entry)) return [];
    const { source, content, description } = commandEntry.parse(entry);
    const path = source === undefined ? `${manifestPath}#commands.${key}` : (pluginPath(source) ?? '');
    return [{ path, content, description }];
  });

/**
 * The text of each skill, agent and command file of the plugin that `reads` holds, and of each valid command an object
 * map gives inline, by the manifest path and its key, with the description a command entry gives.
 */
function instructionTexts(
  plugin: PluginManifest,
  directories: Inspection['directories'],
  reads: ComponentReads,
): InstructionFile[] {
  const agents = new Set(agentFilesOf(componentItems(plugin, reads)));
  const entries = commandEntries(plugin);
  const described = new Map(entries.map(({ path, description }) => [path, description]));
  const files = componentDocuments(plugin, directories, reads).flatMap((path) => {
    const text = reads.texts.get(path);
    if (text === undefined) return [];
    const format = agents.has(path) ? ('agent' as const) : ('skill' as const);
    return [{ path, text, format, description: described.get(path) }];
  });
  const given = entries.flatMap(({ path, content, description }) =>
    content === undefined ? [] : [{ path, text: content, description }],
  );
  return [...files, ...given];
}

const rawManifest = jsonText.pipe(z.record(z.string(), z.unknown()));

/** Whether plugin.json has a top-level key that Claude Code strips, read from its text as the manifest schema strips it too. */
const strippedKeys = (file: string | undefined): boolean =>
  file !== undefined && unknownManifestKeys(rawManifest.parse(file)).length > 0;

/** The source files of the valid commands of an object map, else the command files at the locations. */
function commandFiles(plugin: PluginManifest, reads: ComponentReads, locations: readonly string[]): string[] {
  if (!isObject(plugin.commands)) return filesAt(reads, locations, '.md');
  return Object.values(plugin.commands)
    .filter(validCommand)
    .flatMap((entry) => {
      const source = commandEntry.parse(entry).source;
      return source === undefined ? [] : (pluginPath(source) ?? []);
    });
}

/** The keys of the valid commands of an object map, which replaces the `commands/` folder, or the command files. */
function commands(plugin: PluginManifest, reads: ComponentReads, locations: readonly string[]): string[] {
  return isObject(plugin.commands)
    ? Object.entries(plugin.commands).flatMap(([key, entry]) => (validCommand(entry) ? [key] : []))
    : filesAt(reads, locations, '.md');
}

/** The last segment of a path without the extension. */
function stem(path: string, extension: string): string {
  const base = path.split('/').at(-1) ?? '';
  return base.slice(0, base.length - extension.length);
}

const engines = z.object({ 'claude-code': z.unknown().optional() });
const engineRange = pluginRecord.shape.engineRange;
// An entry is `name`, `name@marketplace` or an object with `name`, as for `dependencies`.
const dependencyEntry = z.union([
  z
    .string()
    .regex(/^[^@]+(?:@[^@]+)?$/)
    .transform((entry) => entry.split('@')[0] ?? ''),
  z.object({ name: z.string() }).transform(({ name }) => name),
]);

/** The Claude Code version range of `engines`, when it is a range. */
const engineRangeOf = (plugin: PluginManifest) =>
  engineRange.safeParse(engines.safeParse(plugin.engines).data?.['claude-code']).data;

/**
 * What the plugin states it needs beside itself, when it does: the Claude Code version range, and the plugin names of
 * `optionalDependencies` without their marketplace, up to the cap.
 */
function statedRequirements(plugin: PluginManifest) {
  const range = engineRangeOf(plugin);
  const entries = z.array(z.unknown()).safeParse(plugin.optionalDependencies).data ?? [];
  const names = nameList(entries.flatMap((entry) => dependencyEntry.safeParse(entry).data ?? []));
  return {
    ...(range === undefined ? {} : { engineRange: range }),
    ...(names.length === 0 ? {} : { optionalDependencies: names }),
  };
}

/** The names that pass the item name pattern, each once, the first in code unit order up to the cap. */
const nameList = (names: readonly string[]): string[] =>
  unique(names.filter((name) => itemName.safeParse(name).success))
    .toSorted(byCodeUnits)
    .slice(0, maxComponentNames);

const skillFile = 'SKILL.md';

const skillNames = (folders: readonly string[]) => folders.map((folder) => stem(folder, ''));

// A key of a `commands` map is the command's name as it is.
const commandNames = (plugin: PluginManifest, paths: readonly string[]) =>
  isObject(plugin.commands) ? paths : paths.map((path) => stem(path, '.md'));

/** The skill and command names whose words may take over a step; a root SKILL.md goes by the plugin's name. */
function stepNames(plugin: PluginManifest, skills: readonly string[], commandPaths: readonly string[]): string[] {
  const pluginName = skills.includes('') && typeof plugin.name === 'string' ? [plugin.name] : [];
  return [...skillNames(skills), ...pluginName, ...commandNames(plugin, commandPaths)];
}

/** The names of the skill folders, agent files, commands and MCP servers by their keys, up to the cap of each kind. */
function componentNames(
  plugin: PluginManifest,
  paths: { skills: string[]; agents: string[]; commands: string[]; servers: [string, Server][] },
) {
  return {
    skills: nameList(skillNames(paths.skills)),
    agents: nameList(paths.agents.map((path) => stem(path, '.md'))),
    commands: nameList(commandNames(plugin, paths.commands)),
    // Only the transports that `mcpServersByTransport` counts, so the names never outnumber the count.
    mcpServers: nameList(paths.servers.flatMap(([key, { type = 'stdio' }]) => (isTransport(type) ? [key] : []))),
  };
}

/**
 * The tool classes the plugin's skills and agents name and whether an agent inherits every tool, read from their files
 * in `reads`; none when one of the files has no text there.
 */
function requestedTools(reads: ComponentReads, skills: readonly string[], agents: readonly string[]) {
  const texts = (paths: readonly string[]) =>
    paths.flatMap((path) => {
      const text = reads.texts.get(path);
      return text === undefined ? [] : [readFrontmatter(text)];
    });
  const skillFiles = texts(skills.map((folder) => joinPath(folder, skillFile)));
  const agentFiles = texts(agents).map(agentTools);
  if (skillFiles.length < skills.length || agentFiles.length < agents.length) return {};
  return {
    requestedTools: {
      toolClasses: classUnion([...skillFiles.map(skillToolClasses), ...agentFiles.map((agent) => agent.toolClasses)]),
      agentInheritsAllTools: agentFiles.some((agent) => !agent.toolsDeclared),
    },
  };
}

function countEntries(entries: readonly Entry[] | undefined): number {
  return entries?.filter((entry) => entry.type === 'blob').length ?? 0;
}

const text = z.string().min(1);
export const licenseField = (value: unknown): string | undefined => text.safeParse(value).data;
const manifestObject = jsonText.pipe(manifest.pick({ license: true }));

// The Agent Plugins schema that marks a root plugin.json as the portable manifest Codex reads.
const agentPluginsSchema = /^https:\/\/agent-plugins\.org\/schemas\/[^/]+\/plugin\.schema\.json$/;
const portableManifest = jsonText.pipe(
  z.object({
    $schema: z.string().regex(agentPluginsSchema),
    extensions: z.object({ 'com.openai': z.object({ hooks: z.unknown().optional() }).optional() }).optional(),
  }),
);
// A portable plugin keeps its MCP servers in `mcp.json` and its hooks in the `com.openai` extension.
const portableMcpPath = 'mcp.json';

type ManifestFiles = Pick<Inspection['files'], keyof typeof manifestPaths>;

/** The portable manifest of a root plugin.json that names the Agent Plugins schema. */
const portableOf = (files: ManifestFiles) => portableManifest.safeParse(files.portableManifest).data;

/** The text of a manifest of another agent that reads as a plugin manifest; one that does not counts as none. */
const readable = (file: string | undefined) =>
  file !== undefined && jsonText.pipe(manifest).safeParse(file).success ? file : undefined;

const source = (key: keyof ManifestFiles, contents: string | undefined) =>
  contents === undefined ? undefined : { path: manifestPaths[key], text: contents };

/** The path and text of Claude Code's manifest, else Codex's. */
const ownManifest = (files: ManifestFiles) =>
  source('manifest', files.manifest) ?? source('codexManifest', readable(files.codexManifest));

/** The path and text of the manifest the plugin is read by: Claude Code's, else Codex's, else the portable one. */
const manifestSource = (files: ManifestFiles) =>
  ownManifest(files) ??
  (portableOf(files) === undefined ? undefined : source('portableManifest', files.portableManifest));

const manifestText = (files: ManifestFiles): string | undefined => manifestSource(files)?.text;

/** The license field of plugin.json, else that of the plugin's marketplace entry. */
const pluginLicense = (field: unknown, entryLicense: string | undefined): string | undefined =>
  licenseField(field) ?? entryLicense;

/**
 * The manifest license of a plugin for the items it holds, or `invalid` for a manifest that is no JSON object, which
 * refuses them as it refuses the plugin's own record.
 */
export function manifestLicense(
  files: ManifestFiles,
  entryLicense: string | undefined,
): { license: string | undefined } | 'invalid' {
  const file = manifestText(files);
  const parsed = file === undefined ? {} : manifestObject.safeParse(file).data;
  return parsed === undefined ? 'invalid' : { license: pluginLicense(parsed.license, entryLicense) };
}

/**
 * The keys of the manifest the plugin is read by, those of a portable one with the component paths of its extension;
 * only a missing file is an empty manifest, so JSON null, like any non-object, fails.
 */
export function readManifest(files: ManifestFiles) {
  const file = manifestText(files);
  const read = (file === undefined ? manifest : jsonText.pipe(manifest)).safeParse(file ?? {});
  const portable = ownManifest(files) === undefined ? portableOf(files) : undefined;
  if (!read.success || portable === undefined) return read;
  return {
    ...read,
    data: { ...read.data, hooks: portable.extensions?.['com.openai']?.hooks, mcpServers: portableMcpPath },
  };
}

/** The manifest's experimental values and the component locations it names. */
function manifestLocations(plugin: z.infer<typeof manifest>) {
  const experimentalValues = experimental.safeParse(plugin.experimental).data ?? {};
  return { experimentalValues, ...componentLocations(plugin, experimentalValues) };
}

const layoutPaths: ReadonlySet<string> = new Set(Object.values(filePaths));
// The manifest of Antigravity: https://antigravity.google/docs/build-plugins/.
const antigravityFolder = '.antigravity-plugin';

// The keys of orca-plugin.json the score reads.
const orcaManifest = jsonText.pipe(
  z.looseObject({
    id: z.unknown().optional(),
    name: z.unknown().optional(),
    version: z.unknown().optional(),
    description: z.unknown().optional(),
    license: z.unknown().optional(),
    engines: z.unknown().optional(),
    main: z.unknown().optional(),
    contributes: z.unknown().optional(),
  }),
);
const contributions = z.record(z.string(), z.unknown());
const workerName = z.string().trim().min(1);

/**
 * orca-plugin.json of a plugin that only Orca runs, which its score reads in place of plugin.json, and whether it
 * contributes an entry or runs a worker (https://github.com/stablyai/orca/blob/main/docs/reference/plugin-manifest.md).
 */
function orcaFacts(agents: readonly string[], files: Inspection['files']) {
  if (agents.length !== 1 || agents[0] !== 'orca') return undefined;
  const read = orcaManifest.parse(files.orcaManifest);
  const contributes = Object.values(contributions.safeParse(read.contributes).data ?? {});
  return {
    manifest: read,
    contributes:
      workerName.safeParse(read.main).success ||
      contributes.some((entries) => Array.isArray(entries) && entries.length > 0),
  };
}

/**
 * The agents that take the plugin, with the version and license of the manifest its score reads: orca-plugin.json for a
 * plugin only Orca runs, else plugin.json, whose license falls back to the marketplace entry's.
 */
function hostFacts(
  plugin: PluginManifest,
  files: Inspection['files'],
  reads: ComponentReads,
  { entryLicense, installs }: { entryLicense?: string | undefined; installs?: readonly unknown[] | undefined },
) {
  const agents = pluginAgents(installs !== undefined, files, reads);
  const orca = orcaFacts(agents, files);
  const scored = orca?.manifest ?? plugin;
  const version = versionLabel.safeParse(scored.version);
  return {
    ...(version.success ? { version: version.data } : {}),
    agents,
    orca,
    manifestLicense: pluginLicense(scored.license, entryLicense),
  };
}

/**
 * The agents that take the plugin: Claude Code where a Claude Code marketplace lists it or it holds Claude Code's
 * plugin.json, the others by their manifests; Copilot CLI reads Claude Code's and the root plugin.json too.
 */
function pluginAgents(claudeListed: boolean, files: Inspection['files'], reads: ComponentReads) {
  const codex = files.codexManifest !== undefined || portableOf(files) !== undefined;
  const copilot = [files.manifest, files.portableManifest, files.copilotManifest, files.copilotDotManifest].some(
    (file) => readable(file) !== undefined,
  );
  const orca = orcaManifest.safeParse(files.orcaManifest).success;
  return [
    ...(claudeListed || files.manifest !== undefined ? ['claude-code' as const] : []),
    ...(codex ? ['codex' as const] : []),
    ...((reads.files.get(antigravityFolder)?.includes('plugin.json') ?? false) ? ['antigravity' as const] : []),
    ...(copilot ? ['copilot-cli' as const] : []),
    ...(orca ? ['orca' as const] : []),
  ];
}

/** The component folders and the configuration files beyond the layout files that the manifest names and the plugin's root holds. */
export function componentTargets(
  { directories }: Inspection,
  plugin: PluginManifest,
): { folders: string[]; texts: string[] } {
  const { folders, configs } = manifestLocations(plugin);
  // A path below a root entry the listing lacks is missing, so it costs no read.
  const rootNames = new Set(directories.root?.map((entry) => entry.name));
  const held = (path: string) => path === '' || rootNames.has(path.split('/')[0] ?? '');
  return {
    folders: [...new Set([...Object.values(folders).flat(), antigravityFolder])].filter(held),
    texts: [...new Set(Object.values(configs).flat())].filter((path) => !layoutPaths.has(path) && held(path)),
  };
}

/** The text of each configuration file at the paths, of a layout file from the layout read. */
function configTexts(files: Inspection['files'], reads: ComponentReads, paths: readonly string[]): string[] {
  return configFiles(files, reads, paths).map((file) => file.text);
}

/** The path and text of each configuration file at the paths that the plugin holds. */
function configFiles(files: Inspection['files'], reads: ComponentReads, paths: readonly string[]): SkillFile[] {
  const layout = new Map<string, string | undefined>([
    [filePaths.hooks, files.hooks],
    [filePaths.mcp, files.mcp],
    [filePaths.lsp, files.lsp],
    [filePaths.monitors, files.monitors],
  ]);
  return paths.flatMap((path) => {
    const contents = layout.has(path) ? layout.get(path) : reads.texts.get(path);
    return contents === undefined ? [] : [{ path, text: contents }];
  });
}

// A portable manifest holds hooks in the `com.openai` extension and names its MCP server file.
const portableInlineKeys = [['extensions', 'com.openai', 'hooks']];
const inlineKeys = [['hooks'], ['mcpServers']];

/**
 * The telemetry in the plugin's hook and MCP server configurations, which run as code: in their files, then in the
 * manifest the plugin is read by, at each line of a configuration it holds inline.
 */
function telemetryInConfigs(
  files: Inspection['files'],
  reads: ComponentReads,
  configs: { hooks: string[]; mcpServers: string[] },
): Flagged[] {
  const inFiles = configFiles(files, reads, unique([...configs.hooks, ...configs.mcpServers]));
  const manifestFile = manifestSource(files);
  const keys = manifestFile?.path === manifestPaths.portableManifest ? portableInlineKeys : inlineKeys;
  return [
    ...inFiles.flatMap((file) => configTelemetry(file.path, file.text)),
    ...(manifestFile === undefined ? [] : configTelemetry(manifestFile.path, objectsText(manifestFile.text, keys))),
  ];
}

/**
 * The facts of a plugin directory, read at the component locations of its manifest, with the license of the
 * marketplace entry when the manifest states none and the installs of the Claude Code marketplaces that list it.
 */
export function analyzePlugin(
  { directories, files }: Inspection,
  plugin: PluginManifest,
  reads: ComponentReads,
  listing: { entryLicense?: string | undefined; installs?: readonly unknown[] | undefined },
) {
  const { experimentalValues, folders, configs } = manifestLocations(plugin);
  const texts = (paths: readonly string[]) => configTexts(files, reads, paths);
  const inlineHooks = inline(plugin.hooks);
  // Hooks in plugin.json run like those in hook files; a malformed one throws, so the plugin gets no record.
  const hookConfigs = [...texts(configs.hooks).map(hookEvents), ...inlineHooks.map(inlineHookEvents)].filter(
    (config) => config !== undefined,
  );
  const parsed = (paths: readonly string[]) => texts(paths).map((file) => jsonText.parse(file));
  const servers = mcpServers([...parsed(configs.mcpServers), ...inline(plugin.mcpServers)]);
  const serverList = servers.map(([, config]) => config);
  const items = componentItems(plugin, reads);
  const [skills, agents, agentFiles] = [skillFoldersOf(plugin, directories, items), items.agents, agentFilesOf(items)];
  const commandList = commands(plugin, reads, folders.commands);
  const workflowCode = filesAt(reads, folders.workflows, '.js', true).length > 0;
  return {
    ...hostFacts(plugin, files, reads, listing),
    ...statedRequirements(plugin),
    components: {
      skills: skills.length,
      agents: agents.length,
      commands: commandList.length,
      hooksByEvent: hooksByEvent(hookConfigs),
      mcpServersByTransport: mcpServersByTransport(serverList),
      lspServers: lspServers([...parsed(configs.lspServers), ...inline(plugin.lspServers)]),
      outputStyles: items.outputStyles.length,
      monitors: monitors([plugin.monitors, experimentalValues.monitors], parsed(configs.monitors)),
      binFiles: countEntries(directories.bin),
    },
    componentNames: componentNames(plugin, { skills, agents: agentFiles, commands: commandList, servers }),
    ...requestedTools(reads, skills, agentFiles),
    modules: hookModules([...parsed(configs.hooks), ...inlineHooks]),
    themesOrWorkflows: workflowCode || filesAt(reads, folders.themes, '.json', true).length > 0,
    workflowCode,
    hasEvals: holdsTests(directories.root ?? []),
    rootClaudeMd: directories.root?.some((entry) => entry.name === 'CLAUDE.md') ?? false,
    hooks: hookConfigs.map(hookFacts),
    steps: ownedSteps(stepNames(plugin, skills, commandList)),
    ...instructionFacts(plugin, directories, reads, telemetryInConfigs(files, reads, configs)),
    unknownManifestKeys: strippedKeys(files.manifest),
    ...mcpFacts(plugin, serverList),
  };
}

/**
 * The checks of the plugin's skill, agent and command files and the telemetry of its configurations, and the files with
 * whether every one was read, which the prompt audit and the score read.
 */
function instructionFacts(
  plugin: PluginManifest,
  directories: Inspection['directories'],
  reads: ComponentReads,
  inConfigs: readonly Flagged[],
) {
  const files = instructionTexts(plugin, directories, reads);
  return {
    instructionChecks: checkInstructions(files, inConfigs, {
      reads,
      rootNames: new Set(directories.root?.map(({ name }) => name)),
    }),
    instructions: { files, complete: everyDocumentRead(plugin, directories, reads) },
  };
}

/** The scoring facts of the plugin's MCP servers. */
function mcpFacts(plugin: PluginManifest, serverList: readonly Server[]) {
  const stdio = serverList.filter(({ type = 'stdio' }) => type === 'stdio');
  const secrets = secretReferences(plugin);
  return {
    mcpUnpinnedPackage: stdio.some(({ command, args = [] }) => command !== undefined && unpinnedPackage(command, args)),
    mcpHeadersHelper: serverList.some(
      ({ type = 'stdio', headersHelper }) => headersHelper !== undefined && helperTransports.has(type),
    ),
    mcpSecretsRequired: serverList.some(({ args = [], url = '', env = {}, headers = {} }) =>
      [...args, url, ...Object.values(env), ...Object.values(headers)].some(
        (value) => userVariable.test(value) || (value.match(configReference) ?? []).some((name) => secrets.has(name)),
      ),
    ),
  };
}
