import { expect, it } from 'vitest';
import { type PluginFacts, pluginAssessment, skillAssessment } from './item-signals.ts';

const emptyPlugin: PluginFacts = {
  rootClaudeMd: false,
  components: {
    skills: 0,
    agents: 0,
    commands: 0,
    hooksByEvent: {},
    mcpServersByTransport: {},
    lspServers: 0,
    outputStyles: 0,
    monitors: 0,
    binFiles: 0,
  },
  modules: 0,
  themesOrWorkflows: false,
  workflowCode: false,
  hasEvals: false,
  hooks: [],
  mcpUnpinnedPackage: false,
  mcpSecretsRequired: false,
  mcpHeadersHelper: false,
  instructionChecks: {
    hiddenUnicode: false,
    pipeToShell: false,
    permissionBypass: false,
    unknownFields: false,
    missingFiles: false,
    unknownTools: false,
    duplicateInstructions: false,
    retiredModel: false,
    findings: [],
  },
  unknownManifestKeys: false,
  instructions: { files: [], complete: true },
  source: { kind: 'github', pin: 'sha' },
  listedIn: [],
};

const fileSignals = { manifestFields: 5, nameValid: true };

it('flags monitors, LSP servers, mod modules, workflow code and an MCP headers helper', () => {
  const { signals, flags } = pluginAssessment(
    {
      ...emptyPlugin,
      components: {
        ...emptyPlugin.components,
        skills: 1,
        hooksByEvent: { PreToolUse: 2 },
        mcpServersByTransport: { stdio: 1, http: 1 },
        lspServers: 1,
        monitors: 2,
      },
      modules: 1,
      workflowCode: true,
      mcpHeadersHelper: true,
    },
    fileSignals,
  );
  expect([signals['hasComponents'], flags]).toEqual([
    true,
    [
      'monitor-background-command',
      'lsp-server-command',
      'mod-module',
      'workflow-code',
      'mcp-remote',
      'mcp-headers-helper',
    ],
  ]);
});

it.each([
  [{}, false],
  [{ themesOrWorkflows: true }, true],
  [{ components: { ...emptyPlugin.components, binFiles: 1 } }, true],
])('tells a plugin with components from an empty one: %j', (facts, hasComponents) =>
  expect(pluginAssessment({ ...emptyPlugin, ...facts }, fileSignals).signals['hasComponents']).toBe(hasComponents),
);

const skillFacts = {
  unrestrictedBash: false,
  scripts: 0,
  tests: false,
  hiddenUnicode: false,
  pipeToShell: false,
  permissionBypass: false,
  findings: [],
  highStakes: false,
  unknownFields: false,
  missingFiles: false,
  unknownTools: false,
  duplicateInstructions: false,
  retiredModel: false,
  words: 500,
  scriptLines: 50,
  allowedTools: [],
};

const skillFile = {
  nameValid: true,
  descriptionLength: 40,
  bodyLines: 10,
  licenseField: true,
  noDatedModels: true,
  listingTokens: 30,
  bodyTokens: 100,
  whenToUse: true,
  exampleBlocks: 2,
  stepCount: 3,
  limits: true,
  progressiveDisclosure: true,
};

it('flags hidden Unicode, a pipe to a shell and a permission bypass in a skill', () =>
  expect(
    skillAssessment({ ...skillFacts, hiddenUnicode: true, pipeToShell: true, permissionBypass: true }, skillFile).flags,
  ).toEqual(['hidden-unicode', 'pipe-to-shell', 'permission-bypass']));

it('measures the read time of a skill in minutes and the tool classes it requests', () =>
  expect(skillAssessment({ ...skillFacts, allowedTools: ['read', 'bash'] }, skillFile).signals).toMatchObject({
    readMinutes: 5,
    toolClasses: 2,
  }));

it('labels a high-stakes skill', () =>
  expect(skillAssessment({ ...skillFacts, highStakes: true }, skillFile).flags).toEqual(['high-stakes']));

it.each([
  [true, true, 1],
  [false, false, 0],
])('measures the instruction files of a plugin only when every one was read (%s)', (complete, read, share) =>
  expect(
    pluginAssessment(
      {
        ...emptyPlugin,
        components: { ...emptyPlugin.components, skills: 1 },
        instructions: {
          files: [
            { path: 'skills/a/SKILL.md', text: '---\ndescription: Use when you ask claude-3-opus.\n---\nAsk.\n' },
          ],
          complete,
        },
      },
      fileSignals,
    ).signals,
  ).toMatchObject({ instructionsRead: read, noDatedModels: false, componentWhenShare: share }),
);
