<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/CedarLoom/brand/v1.0.0/cedarloom-dark.svg">
    <img src="https://raw.githubusercontent.com/CedarLoom/brand/v1.0.0/cedarloom-light.svg" alt="CedarLoom" width="400">
  </picture>
</p>

# CedarLoom Directory

[![Sponsor](https://img.shields.io/badge/Sponsor-eikelandin-db61a2?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/eikelandin)
[![CI](https://github.com/CedarLoom/directory/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/CedarLoom/directory/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](REUSE.toml)

The CedarLoom Directory helps you find skills and plugins for coding agents: [Claude Code](https://code.claude.com/docs/en/overview), Codex, Antigravity, OpenCode, Copilot CLI and Orca, and the makers' CedarLoom extensions. Each item links to its source, and each skill and plugin has a score from 0 to 100, built from facts such as how recently it was updated, its license and risky patterns in its files.

## Start here

1. Open [cedarloom.github.io/directory](https://cedarloom.github.io/directory/).
2. Pick a kind of item, such as Skills (the kinds are explained below). The list starts with the highest score.
3. Open an item. Its page shows where each point of its score came from, the commands that install it, the agents it works in and its score history.

The [Method page](https://cedarloom.github.io/directory/method/) explains how each score is built. [Check a file](https://cedarloom.github.io/directory/check/) scores a pasted SKILL.md or plugin.json in your browser, without uploading it. [Data for agents](https://cedarloom.github.io/directory/for-agents/) describes the published JSON files and the Atom feed of new and changed scores.

## What it lists

| Kind      | What it is                                                                                      |
| --------- | ----------------------------------------------------------------------------------------------- |
| Skill     | Instructions and files that a coding agent loads when a task needs them.                        |
| Plugin    | A package you install into a coding agent. It can bundle skills, agents, hooks and MCP servers. |
| Extension | An add-on for CedarLoom by its makers. It has no score.                                         |

## What the score means

- It is computed the same way for every item of a kind, from public facts. Nobody sets a score by hand.
- Nothing is installed or run, so the score does not say whether an item works.
- The score adds up points for reception, maintenance, license, quality, token cost, safety and content, and for a plugin a listing in an official marketplace.
- Reception counts the stars of the item's repository, the stars it gained in 30 days and, for a skill, how often it was installed. Stars count for the whole repository, not for one item inside it.
- A model writes an item's summary and, for a skill, a review of its SKILL.md, and grades its text in a prompt audit. The page marks each as written by a model that can be wrong; none of them changes the score.
- Safety flags mark patterns that need care, such as a skill that allows any shell command without asking. They are not a security audit.
- The collector runs every day. When a run fails, the site keeps the data of the last run that passed.

To correct an entry, or to have an item you made removed, [open an issue](https://github.com/CedarLoom/directory/issues/new/choose) with the correction or removal form.

## Work on the Directory

To change the site or the scoring, run the site on your computer with sample data. You need Git, Node.js 26 and pnpm 12, or Podman for the dev container in `.devcontainer/`, which holds them with uv and the Playwright browsers. Use a checkout either on your computer or in the container, as each installs its own `node_modules`. In VS Code, set `dev.containers.copyGitConfig` to `false` and `dev.containers.gitCredentialHelperConfigLocation` to `none`, so no Git credentials enter the container.

```bash
git clone https://github.com/CedarLoom/directory.git
cd directory
pnpm install --frozen-lockfile --ignore-scripts
cp -R apps/site/fixtures/data apps/site/data
pnpm --filter @directory/site run dev
```

The `cp` line copies the sample data to where the site reads it. The last line starts the site and prints a local address to open in your browser.

The repository holds:

| Path                 | Holds                                             |
| -------------------- | ------------------------------------------------- |
| `packages/contracts` | record schemas, canonical JSON and content hash   |
| `packages/scoring`   | rubric loader and scorer                          |
| `apps/collector`     | reads the sources and writes the records          |
| `apps/site`          | the site                                          |
| `rubrics`            | the released rubric of each kind and their hashes |
| `curation`           | exclusions, categories and score corrections      |
| `audits`             | the prompt audits the refresh attaches            |

- Development: [AGENTS.md](AGENTS.md) lists the commands and rules
- Licenses: [REUSE.toml](REUSE.toml)
