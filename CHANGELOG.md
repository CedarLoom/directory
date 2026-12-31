# Changelog

## [0.22.0](https://github.com/CedarLoom/directory/compare/v0.21.0...v0.22.0) (2026-12-31)


### Features

* list all of CedarLoom's own items and write a sitemap ([#460](https://github.com/CedarLoom/directory/issues/460)) ([178a21b](https://github.com/CedarLoom/directory/commit/178a21bd9fcb26fd705d3921cfc1399d00353361))


### Bug fixes

* **deps:** update minimatch to 11.0.28 ([#458](https://github.com/CedarLoom/directory/issues/458)) ([788479f](https://github.com/CedarLoom/directory/commit/788479f3e7ccb2ee0da17a47b19be0a29e4c1b98))

## [0.21.0](https://github.com/CedarLoom/directory/compare/v0.20.1...v0.21.0) (2026-12-28)


### Features

* **site:** publish a search index of the Directory's own pages ([#451](https://github.com/CedarLoom/directory/issues/451)) ([5c21029](https://github.com/CedarLoom/directory/commit/5c21029142d3ab4559eb647511147c69c443137a))

## [0.20.1](https://github.com/CedarLoom/directory/compare/v0.20.0...v0.20.1) (2026-12-26)


### Bug fixes

* **collector:** read marketplace entries that name their root as . or one skills path ([#448](https://github.com/CedarLoom/directory/issues/448)) ([548c6ff](https://github.com/CedarLoom/directory/commit/548c6ffb27dcc15014e6a53f39769618302f1d09))

## [0.20.0](https://github.com/CedarLoom/directory/compare/v0.19.0...v0.20.0) (2026-12-24)


### Features

* **site:** the Products menu shows the main products only ([#444](https://github.com/CedarLoom/directory/issues/444)) ([ad867f6](https://github.com/CedarLoom/directory/commit/ad867f6628891db9974fc5f0510e3bd26f6ce0d1))

## [0.19.0](https://github.com/CedarLoom/directory/compare/v0.18.1...v0.19.0) (2026-12-23)


### Features

* **site:** the shared product switcher from @cedarloom/brand ([#426](https://github.com/CedarLoom/directory/issues/426)) ([b185d05](https://github.com/CedarLoom/directory/commit/b185d0595a56db9f10e9f45f1190989937aea7c4))


### Bug fixes

* **collector:** read the cedarloom marketplace from stable, and run visual in the site job ([#429](https://github.com/CedarLoom/directory/issues/429)) ([38fcbb9](https://github.com/CedarLoom/directory/commit/38fcbb9bb098ec5c854ccf11d06bc554c09472f7))

## [0.18.1](https://github.com/CedarLoom/directory/compare/v0.18.0...v0.18.1) (2026-12-18)


### Bug fixes

* **collector:** leave a source repository that is gone out of the run ([#416](https://github.com/CedarLoom/directory/issues/416)) ([d1918bd](https://github.com/CedarLoom/directory/commit/d1918bd394fca668f8c93c1af3476f521571f8fc))

## [0.18.0](https://github.com/CedarLoom/directory/compare/v0.17.1...v0.18.0) (2026-12-18)


### Features

* **collector:** SUMMARY_REDO=1 asks the model for every summary in a local run ([#412](https://github.com/CedarLoom/directory/issues/412)) ([5022549](https://github.com/CedarLoom/directory/commit/5022549d7c5214e0e7bf31683fe8963c638559a1))


### Documentation

* load the README logos from CedarLoom/brand ([#414](https://github.com/CedarLoom/directory/issues/414)) ([873e340](https://github.com/CedarLoom/directory/commit/873e340c0c9b8943f9d702fa47786a86de7f3724))

## [0.17.1](https://github.com/CedarLoom/directory/compare/v0.17.0...v0.17.1) (2026-12-18)


### Bug fixes

* **collector:** read the makers' knowledge packs from CedarLoom/vault, which replaced CedarLoom/second-brain ([#407](https://github.com/CedarLoom/directory/issues/407)) ([e265867](https://github.com/CedarLoom/directory/commit/e265867dca8a5e9eec631fb882694b2fc0030034))

## [0.17.0](https://github.com/CedarLoom/directory/compare/v0.16.2...v0.17.0) (2026-12-18)


### Features

* **collector:** list the makers' CedarLoom extensions as items of kind extension ([#397](https://github.com/CedarLoom/directory/issues/397)) ([304c6fe](https://github.com/CedarLoom/directory/commit/304c6fea433d407732d4efdb1c74e869b151a1dc))
* **site:** show CedarLoom extensions as their own kind ([#398](https://github.com/CedarLoom/directory/issues/398)) ([8804eca](https://github.com/CedarLoom/directory/commit/8804eca55c8129a04f9841c0c8277572df67b5f2))
* **site:** the Extensions list offers no score or agent controls, and sorts by name ([#403](https://github.com/CedarLoom/directory/issues/403)) ([c29af81](https://github.com/CedarLoom/directory/commit/c29af8166ca3aeb293a7e46eeead613726fa190a))


### Bug fixes

* **collector:** refuse one skill whose files cannot be read, and read the rest ([#390](https://github.com/CedarLoom/directory/issues/390)) ([89b8028](https://github.com/CedarLoom/directory/commit/89b8028e0f0a9e2cd3fb67b819c6c489efd7dec9))
* **collector:** survive a claude that closes its input early, and log unreadable previous skills ([#387](https://github.com/CedarLoom/directory/issues/387)) ([dd2f2ae](https://github.com/CedarLoom/directory/commit/dd2f2aea21a42666d3e395460624f500d24d54c0))
* **collector:** trim a clean audit reason as a summary is trimmed ([#391](https://github.com/CedarLoom/directory/issues/391)) ([4001142](https://github.com/CedarLoom/directory/commit/4001142ed1009557fde35f8a6fed9e6add5f39f5))
* **scoring:** read a heading with a line separator for the high-stakes cap ([#389](https://github.com/CedarLoom/directory/issues/389)) ([fa31b39](https://github.com/CedarLoom/directory/commit/fa31b398265a0dbdc68d1f80871efc3e7b84d650))
* **site:** take the brand at the commit that links the app in CedarLoom/cedarloom ([#404](https://github.com/CedarLoom/directory/issues/404)) ([98b7b37](https://github.com/CedarLoom/directory/commit/98b7b37e2c06c6986cb3a7a47e11c6d91d4fc20c))
* **site:** treat a missing kind slice as empty ([#402](https://github.com/CedarLoom/directory/issues/402)) ([179ed46](https://github.com/CedarLoom/directory/commit/179ed4686cf1f97d27b372f72b7abf0a22aceef2))


### Performance

* **site:** a list page shows its prerendered first page and fetches the rows of its kind ([#395](https://github.com/CedarLoom/directory/issues/395)) ([b095000](https://github.com/CedarLoom/directory/commit/b0950007ec9948771fb54a80507692630f4ae0e0))
* **site:** an item page fetches its own data files instead of bundling a map of all of them ([#394](https://github.com/CedarLoom/directory/issues/394)) ([6c5a4ae](https://github.com/CedarLoom/directory/commit/6c5a4ae363f51f7b9a147f4ba4b66bdfc8e8c783))
* **site:** list the for-agents tag links without loading the index ([#392](https://github.com/CedarLoom/directory/issues/392)) ([659e958](https://github.com/CedarLoom/directory/commit/659e958efd304617bea70a652280de0791aaf231))
* **site:** lowercase each row once and run the text filter once for the choice counts ([#393](https://github.com/CedarLoom/directory/issues/393)) ([52b4d58](https://github.com/CedarLoom/directory/commit/52b4d58af0822ee137a384b29c7cb5069a8ac9b3))


### Documentation

* **refresh:** publication goes forward only across a data contract change ([#401](https://github.com/CedarLoom/directory/issues/401)) ([af3cb8d](https://github.com/CedarLoom/directory/commit/af3cb8de0c6a021e1db3018c933244eee602274a))

## [0.16.2](https://github.com/CedarLoom/directory/compare/v0.16.1...v0.16.2) (2026-12-17)


### Bug fixes

* **site:** stop the home intro naming four of the six agents the Directory reads ([#377](https://github.com/CedarLoom/directory/issues/377)) ([646c907](https://github.com/CedarLoom/directory/commit/646c907d17343b91852851ce41c188bcdb56761c))


### Documentation

* final pass docs for the README ([#378](https://github.com/CedarLoom/directory/issues/378)) ([1a79779](https://github.com/CedarLoom/directory/commit/1a79779e4d03d79f2237cb1ef00356d3340048f0))

## [0.16.1](https://github.com/CedarLoom/directory/compare/v0.16.0...v0.16.1) (2026-12-16)


### Bug fixes

* **collector:** repair safe summary punctuation, non-domain dots, line parsing and sentence caps ([#371](https://github.com/CedarLoom/directory/issues/371)) ([957c3c8](https://github.com/CedarLoom/directory/commit/957c3c88485a011e7e7a06e88e0a53fdaae041d2))
* remove two audit entries at the owner's request and exclude their source ([#374](https://github.com/CedarLoom/directory/issues/374)) ([3a84fa5](https://github.com/CedarLoom/directory/commit/3a84fa5a44be536e3f5195124b6eab8924eb4c86))

## [0.16.0](https://github.com/CedarLoom/directory/compare/v0.15.1...v0.16.0) (2026-12-15)


### Features

* score Orca plugins from orca-plugin.json with plugin rubric 5.4.0 ([#370](https://github.com/CedarLoom/directory/issues/370)) ([7d6992c](https://github.com/CedarLoom/directory/commit/7d6992cf2dc647f79debeccc7d80c5c0c8d1710f))
* show the latest audit pass cost on the method page ([#367](https://github.com/CedarLoom/directory/issues/367)) ([c4d1f28](https://github.com/CedarLoom/directory/commit/c4d1f2882665d34b835c173523a1337e15433cfa))


### Bug fixes

* align method reuse copy, strip quoted frontmatter comments, and enforce contract rules ([#362](https://github.com/CedarLoom/directory/issues/362)) ([1688a77](https://github.com/CedarLoom/directory/commit/1688a77029d1b7fb1a4aab6407e48d833a1eb3d5))


### Documentation

* **agents:** AGENTS.md keeps the always-needed rules, detail moves to linked docs ([#369](https://github.com/CedarLoom/directory/issues/369)) ([8806138](https://github.com/CedarLoom/directory/commit/88061382a2362a45ff792c9b4e1fd4fa4bb70481))

## [0.15.1](https://github.com/CedarLoom/directory/compare/v0.15.0...v0.15.1) (2026-12-15)


### Bug fixes

* **collector:** end only the summary step on capability-list errors and cap score histories separately ([#364](https://github.com/CedarLoom/directory/issues/364)) ([ea82489](https://github.com/CedarLoom/directory/commit/ea82489681cfddec04ad4e8266656baf8d0f3719))

## [0.15.0](https://github.com/CedarLoom/directory/compare/v0.14.0...v0.15.0) (2026-12-15)


### ⚠ BREAKING CHANGES

* **collector:** write item summaries with Claude models only, dropping the Gemini provider ([#339](https://github.com/CedarLoom/directory/issues/339))

### Features

* **collector:** audit through the Message Batches API as a provider, at medium effort in rubric 5.1.0 ([#336](https://github.com/CedarLoom/directory/issues/336)) ([d6d2549](https://github.com/CedarLoom/directory/commit/d6d25493b718bda9f2092d9c33a2f3a6fcdb7d23))
* **collector:** write item summaries with Claude models only, dropping the Gemini provider ([#339](https://github.com/CedarLoom/directory/issues/339)) ([9c5e56a](https://github.com/CedarLoom/directory/commit/9c5e56af380947704064a8a13939e2368cd45e7d))
* give items a category by area and read the Copilot CLI and Orca plugin manifests ([#348](https://github.com/CedarLoom/directory/issues/348)) ([f75399e](https://github.com/CedarLoom/directory/commit/f75399efa207064d2b92275b48de5ee211199b6e))


### Bug fixes

* **collector:** reuse only summaries a Claude model wrote, so the refresh writes new ones for the others ([#355](https://github.com/CedarLoom/directory/issues/355)) ([46b330b](https://github.com/CedarLoom/directory/commit/46b330b58f8071cf2ca11d6807fc6acfa620512e))
* **rubrics:** spell out the reason rules in the judged instructions of rubric 5.2.0 ([#341](https://github.com/CedarLoom/directory/issues/341)) ([8b8c278](https://github.com/CedarLoom/directory/commit/8b8c2789c0c1997b1797a84990d9854a8399a12d))


### Documentation

* **agents:** keep AGENTS.md to the rules, area detail in docs/agents ([#360](https://github.com/CedarLoom/directory/issues/360)) ([27213c5](https://github.com/CedarLoom/directory/commit/27213c554e99b4d5bfc4fb788aa2a2e2ca80bb9f))

## [0.14.0](https://github.com/CedarLoom/directory/compare/v0.13.0...v0.14.0) (2026-12-14)


### Features

* **scoring:** rubric 4.1.0 scores the per-turn listing of skills and plugins ([#322](https://github.com/CedarLoom/directory/issues/322)) ([f0a2816](https://github.com/CedarLoom/directory/commit/f0a281689f7abf8576f495bcbbe4c27bd64b7d2f))
* **scoring:** rubric 5.0.0 with content signals and labels for missing files, unknown tools, duplicates and retired models ([#325](https://github.com/CedarLoom/directory/issues/325)) ([fa6ea87](https://github.com/CedarLoom/directory/commit/fa6ea87d9e4775f484ff039056ddd936fa2e8ad2))
* **site:** add a front page search, link the data for agents, trim the cards and add method contents ([#319](https://github.com/CedarLoom/directory/issues/319)) ([3e74c78](https://github.com/CedarLoom/directory/commit/3e74c787085065266a3b53d1e84e9b615ced0444))
* **site:** add a theme toggle, a phone menu dialog and install-first item pages ([#318](https://github.com/CedarLoom/directory/issues/318)) ([fd684d1](https://github.com/CedarLoom/directory/commit/fd684d1ad9874dab9e2fa693adfe433778f2c32c))


### Bug Fixes

* **collector:** ask once more for an audit whose reasons break the summary rules ([#327](https://github.com/CedarLoom/directory/issues/327)) ([f0b8951](https://github.com/CedarLoom/directory/commit/f0b895120b63fc78751f36c2fb61ffbbf089ead0))
* **site:** show the active filter count with Clear filters, explain invalid bounds and switch the skill install host ([#323](https://github.com/CedarLoom/directory/issues/323)) ([249a222](https://github.com/CedarLoom/directory/commit/249a22228730e6cd46fe7616188438af18f6cf6b))

## [0.13.0](https://github.com/CedarLoom/directory/compare/v0.12.0...v0.13.0) (2026-12-14)


### Features

* **collector:** flag telemetry in plugin hook commands and MCP server configs ([#320](https://github.com/CedarLoom/directory/issues/320)) ([9eb3435](https://github.com/CedarLoom/directory/commit/9eb343584a328e768bf769ea0f4f8332730c8646))

## [0.12.0](https://github.com/CedarLoom/directory/compare/v0.11.0...v0.12.0) (2026-12-14)


### Features

* **scoring:** rubric 4.0.0 for skills and plugins with a model-judged prompt audit ([#310](https://github.com/CedarLoom/directory/issues/310)) ([39a4fa5](https://github.com/CedarLoom/directory/commit/39a4fa5a0efa8e68637f5134d7877f9624cd30b6))

## [0.11.0](https://github.com/CedarLoom/directory/compare/v0.10.0...v0.11.0) (2026-12-14)


### Features

* **collector:** record per-skill installs and the 30-day star gain as signals ([#300](https://github.com/CedarLoom/directory/issues/300)) ([0f79ce9](https://github.com/CedarLoom/directory/commit/0f79ce98cb735fc214a7dc588e98e34737fb62f7))

## [0.10.0](https://github.com/CedarLoom/directory/compare/v0.9.1...v0.10.0) (2026-12-13)


### Features

* list the plugins of the official Codex marketplace ([#293](https://github.com/CedarLoom/directory/issues/293)) ([8126581](https://github.com/CedarLoom/directory/commit/8126581c6c435e4f4921ac2d55149156c1f47071))
* record which agents each skill and plugin works in ([#291](https://github.com/CedarLoom/directory/issues/291)) ([00cb45c](https://github.com/CedarLoom/directory/commit/00cb45c907fb2352e27d7c7ea3cdcbefb05dffe5))
* replace the skills.sh tiles of the front page with tiles from the Directory's own data ([#282](https://github.com/CedarLoom/directory/issues/282)) ([0e60180](https://github.com/CedarLoom/directory/commit/0e601804f82ac7bc65ac059c1c866f7b2fd3e91d))
* **site:** show the agents each item works in, with an agent filter ([#292](https://github.com/CedarLoom/directory/issues/292)) ([b3258f9](https://github.com/CedarLoom/directory/commit/b3258f9fa85bfabd00eb864a4664bd6500e53e2d))
* **site:** take the shared top bar entry Integrations ([#290](https://github.com/CedarLoom/directory/issues/290)) ([ef04bdd](https://github.com/CedarLoom/directory/commit/ef04bddc4b5315bd19bb6e6ae4a80ccef98c9ed9))
* **site:** take the shared top bar of Home, App, Workflow, CLI, Directory and Plugins ([#285](https://github.com/CedarLoom/directory/issues/285)) ([03caac7](https://github.com/CedarLoom/directory/commit/03caac74c51ee6b05eb0ca3d7ad86134f2c5464d))
* **site:** take the shared top bar of Home, Workflow, CLI, App, Directory and Plugins ([#289](https://github.com/CedarLoom/directory/issues/289)) ([55e9212](https://github.com/CedarLoom/directory/commit/55e9212c082b44d60bb54d9b5e905c33cbbecf5a))


### Bug Fixes

* let the front page tiles of a short row widen to fill it ([#284](https://github.com/CedarLoom/directory/issues/284)) ([868de67](https://github.com/CedarLoom/directory/commit/868de6770cb1786f67b5b4ef444f7541a4b82ded))

## [0.9.1](https://github.com/CedarLoom/directory/compare/v0.9.0...v0.9.1) (2026-12-13)


### Bug Fixes

* keep every summary that passes today's checks, whatever model or prompt wrote it ([#280](https://github.com/CedarLoom/directory/issues/280)) ([e223701](https://github.com/CedarLoom/directory/commit/e223701e261fabbfbc5f04c4a62ce5f440926b43))

## [0.9.0](https://github.com/CedarLoom/directory/compare/v0.8.0...v0.9.0) (2026-12-12)


### Features

* reuse the summaries of a failed refresh with collect --summaries-from ([#277](https://github.com/CedarLoom/directory/issues/277)) ([5f18988](https://github.com/CedarLoom/directory/commit/5f18988df938265376e856248dba92c6336d810a))


### Bug Fixes

* reuse a skill summary of the chosen model from --summaries-from over the last run's of another model ([#279](https://github.com/CedarLoom/directory/issues/279)) ([41e2948](https://github.com/CedarLoom/directory/commit/41e294838e021fde3106c77814e8aa9244477cc3))

## [0.8.0](https://github.com/CedarLoom/directory/compare/v0.7.0...v0.8.0) (2026-12-12)


### ⚠ BREAKING CHANGES

* list plugins and skills only; MCP servers, agents, hooks and output styles go ([#276](https://github.com/CedarLoom/directory/issues/276))

### Features

* list plugins and skills only; MCP servers, agents, hooks and output styles go ([#276](https://github.com/CedarLoom/directory/issues/276)) ([7f11bb8](https://github.com/CedarLoom/directory/commit/7f11bb87178850526040266446c2d3cf0f1fb9e9))


### Bug Fixes

* let Claude summaries think so Haiku passes the summary rules, and pass ANTHROPIC_API_KEY to the refresh ([#272](https://github.com/CedarLoom/directory/issues/272)) ([361b0f6](https://github.com/CedarLoom/directory/commit/361b0f664fb62dca0f1694e52ae21e2bf8d1045c))
* spell out the summary rules for Haiku, replace dashes and quotation marks, and ask again only for dropped answers ([#274](https://github.com/CedarLoom/directory/issues/274)) ([8ac7432](https://github.com/CedarLoom/directory/commit/8ac7432ceebccade578fcabf0747a7791bd9f78c))

## [0.7.0](https://github.com/CedarLoom/directory/compare/v0.6.0...v0.7.0) (2026-12-11)


### Features

* review each skill's SKILL.md by the summary model and show it on the item page ([#269](https://github.com/CedarLoom/directory/issues/269)) ([b558e78](https://github.com/CedarLoom/directory/commit/b558e785696fbfb591e05e213c48d56451f2c14a))
* show a skill's read time, instruction list and an Adapt it prompt, and score short, narrow skills higher ([#268](https://github.com/CedarLoom/directory/issues/268)) ([102cbb9](https://github.com/CedarLoom/directory/commit/102cbb97a36ef48a4e31da2af6556f67cd02cd8d))

## [0.6.0](https://github.com/CedarLoom/directory/compare/v0.5.0...v0.6.0) (2026-12-10)


### Features

* **collector:** label unknown frontmatter fields, plugin.json keys and missing skill files ([#266](https://github.com/CedarLoom/directory/issues/266)) ([a46d9de](https://github.com/CedarLoom/directory/commit/a46d9defd04cd4f73bf435da78a90b87119803ba))

## [0.5.0](https://github.com/CedarLoom/directory/compare/v0.4.0...v0.5.0) (2026-12-10)


### Features

* **collector:** flag the skill, agent and command files of plugins like skills ([#261](https://github.com/CedarLoom/directory/issues/261)) ([69accd8](https://github.com/CedarLoom/directory/commit/69accd8f7ff675f9323aef2ea3eceb2b9de51c13))
* **collector:** search four more GitHub topics for plugin marketplaces ([#257](https://github.com/CedarLoom/directory/issues/257)) ([caf0e0e](https://github.com/CedarLoom/directory/commit/caf0e0eb5e847c2f0675dbf75b343198a02eb69d))
* **collector:** show telemetry and paid promotion of skills as information labels ([#260](https://github.com/CedarLoom/directory/issues/260)) ([e9ce80b](https://github.com/CedarLoom/directory/commit/e9ce80b234073d69d9138a05d12e10ea476f97f3))
* pin each rating to its commit and show instruction changes since the last rating ([#252](https://github.com/CedarLoom/directory/issues/252)) ([9621649](https://github.com/CedarLoom/directory/commit/9621649e22ff3e180aefb8bb447fc1218437a0f1))
* **scoring:** flag instructions that weaken guardrails ([#262](https://github.com/CedarLoom/directory/issues/262)) ([ca190e4](https://github.com/CedarLoom/directory/commit/ca190e49aa043ba80e6716f751375011cf8d10e7))
* **scoring:** label high-stakes skills and keep them below the high band without tests ([#264](https://github.com/CedarLoom/directory/issues/264)) ([686b52c](https://github.com/CedarLoom/directory/commit/686b52ccfebc46adb5d888c2adbd6b8c79f13ae8))
* **scoring:** score only risk flags for agents, hooks and MCP servers ([#265](https://github.com/CedarLoom/directory/issues/265)) ([33e2249](https://github.com/CedarLoom/directory/commit/33e2249ea824a97127f82c1a59af15360072aebd))


### Bug Fixes

* **collector:** count tests and test folders as shipped evals of a plugin ([#259](https://github.com/CedarLoom/directory/issues/259)) ([3322ab8](https://github.com/CedarLoom/directory/commit/3322ab876bb57d84aae112b8d4629a12c1c6320c))
* **collector:** ride out GitHub GraphQL 5xx bursts with longer waits and smaller batches ([#253](https://github.com/CedarLoom/directory/issues/253)) ([d5f8690](https://github.com/CedarLoom/directory/commit/d5f869086204aa2dc6b75934b8002d6b7d683af5))


### Performance Improvements

* **site:** load the message catalog per route ([#263](https://github.com/CedarLoom/directory/issues/263)) ([e1fa152](https://github.com/CedarLoom/directory/commit/e1fa15229b101f2006befaa0f1b1ce98109122a4))

## [0.4.0](https://github.com/CedarLoom/directory/compare/v0.3.0...v0.4.0) (2026-12-09)


### ⚠ BREAKING CHANGES

* **scoring:** score only risk flags; show capabilities and shipped evals as information labels ([#245](https://github.com/CedarLoom/directory/issues/245))

### Features

* CedarLoom fit labels with reasons ([#238](https://github.com/CedarLoom/directory/issues/238)) ([3b26b4b](https://github.com/CedarLoom/directory/commit/3b26b4b3a285778d883e1ef16b36ef7ff5f92d03))
* **scoring:** flag injection phrases, hidden comments, remote instructions, credential access and prompt capture in skills ([#240](https://github.com/CedarLoom/directory/issues/240)) ([311be2d](https://github.com/CedarLoom/directory/commit/311be2d4a8a4e009c260a82d9a94a453a3bdc330))
* **scoring:** score only risk flags; show capabilities and shipped evals as information labels ([#245](https://github.com/CedarLoom/directory/issues/245)) ([2c7a8be](https://github.com/CedarLoom/directory/commit/2c7a8bed68344d68791b8a729e0ad8353f394b3d))
* **site:** check a pasted SKILL.md or plugin.json against the rubric ([#237](https://github.com/CedarLoom/directory/issues/237)) ([f33ed66](https://github.com/CedarLoom/directory/commit/f33ed66bdb8598e9d6f450ce130ad4d2508992ca))
* **site:** show related items on item pages and remove the graph page ([#231](https://github.com/CedarLoom/directory/issues/231)) ([409f208](https://github.com/CedarLoom/directory/commit/409f208e67f9f5396a0ff128dfb4c5f5f5e1cee6))
* **site:** write a score badge per item and show its Markdown on the item page ([#235](https://github.com/CedarLoom/directory/issues/235)) ([490b191](https://github.com/CedarLoom/directory/commit/490b19139ed9df335899de7926bfb1aa64d56585))


### Bug Fixes

* **site:** take the shared top bar of Home, Workflow, CLI, Directory, Orca plugins and App ([#232](https://github.com/CedarLoom/directory/issues/232)) ([e03bcd8](https://github.com/CedarLoom/directory/commit/e03bcd823f2c28dbc931f246bf08f7852cd331d4))

## [0.3.0](https://github.com/CedarLoom/directory/compare/v0.2.0...v0.3.0) (2026-12-08)


### Features

* add skills.sh All time, Trending and Hot rankings ([#197](https://github.com/CedarLoom/directory/issues/197)) ([62bc3b1](https://github.com/CedarLoom/directory/commit/62bc3b12e0ac3c839d64a0b1af55ecc8f39e2179))
* **collector:** fill missing summaries with Gemini and keep summaries of other models ([#187](https://github.com/CedarLoom/directory/issues/187)) ([48936a5](https://github.com/CedarLoom/directory/commit/48936a508101b0ad1947d0a5590647adb7688696))
* **collector:** fill tags from repository topics and search two more skill topics ([#154](https://github.com/CedarLoom/directory/issues/154)) ([d8c5b2b](https://github.com/CedarLoom/directory/commit/d8c5b2b0252efa38ab8b9901a3935bb2b67a9837))
* **collector:** find skills where the skills CLI finds them ([#161](https://github.com/CedarLoom/directory/issues/161)) ([5af72c1](https://github.com/CedarLoom/directory/commit/5af72c135e7f52ef88f6b2ea3edef62f9803539a))
* **collector:** read skills.sh boards, retain live skills, and raise skill cap to 2000 ([#191](https://github.com/CedarLoom/directory/issues/191)) ([5ccca35](https://github.com/CedarLoom/directory/commit/5ccca35e56cade4b02ba6a3f6d78169004a7aeee))
* **collector:** read the remaining official Anthropic marketplaces ([#218](https://github.com/CedarLoom/directory/issues/218)) ([2937af6](https://github.com/CedarLoom/directory/commit/2937af61bea089748448a83bda585103ed468b2c))
* **collector:** record the engine range, optional dependencies and commit refs of plugins ([#219](https://github.com/CedarLoom/directory/issues/219)) ([49711f9](https://github.com/CedarLoom/directory/commit/49711f94bdbc5a4d47be2b2b7742257854c09fdd))
* **collector:** summaries from the repository description too, with the gained count in the run report ([#166](https://github.com/CedarLoom/directory/issues/166)) ([34beb4b](https://github.com/CedarLoom/directory/commit/34beb4b240c8098d83ccce5c7bc587d2c232c72e))
* **collector:** write item summaries with Claude Haiku 5.5, every item in one run ([#171](https://github.com/CedarLoom/directory/issues/171)) ([a6b75ac](https://github.com/CedarLoom/directory/commit/a6b75ac0c6e6e0f1147aed6259cae8604846c68c))
* focus Directory on skills, plugins, and MCP servers ([#189](https://github.com/CedarLoom/directory/issues/189)) ([4054548](https://github.com/CedarLoom/directory/commit/405454891753a8aa6323b68104bebc303e93eec0))
* index slices per kind and tag for agents, and every skill of a repository ([#167](https://github.com/CedarLoom/directory/issues/167)) ([bddedc3](https://github.com/CedarLoom/directory/commit/bddedc34d624ef0f97e397f6cbcd2f1fa807992c))
* records carry the owner avatar and the item's last commit ([#155](https://github.com/CedarLoom/directory/issues/155)) ([53f0e41](https://github.com/CedarLoom/directory/commit/53f0e410419d54fc3cc0a31724f9db226c305378))
* **scoring:** add 30-point user reception category and v2.0.0 rubrics ([#190](https://github.com/CedarLoom/directory/issues/190)) ([13fd8ea](https://github.com/CedarLoom/directory/commit/13fd8ea730d884caf2274a76305b7713b86379dd))
* **scoring:** flag hidden Unicode, piped installs and permission bypass in skills ([#196](https://github.com/CedarLoom/directory/issues/196)) ([76c2d2b](https://github.com/CedarLoom/directory/commit/76c2d2ba948f58394661dc9218c6d5abc7ee2a67))
* search and list rows reach the generated summary ([#158](https://github.com/CedarLoom/directory/issues/158)) ([577507f](https://github.com/CedarLoom/directory/commit/577507f3ae562a14f04ead3841913f4bc868b2a8))
* show a skill's folder at a commit and a plugin's pin on item pages ([#163](https://github.com/CedarLoom/directory/issues/163)) ([8c189a3](https://github.com/CedarLoom/directory/commit/8c189a335007e2a4686bcd9e6db740e2b42db99a))
* **site:** add the item graph of items, marketplaces and tag clusters ([#223](https://github.com/CedarLoom/directory/issues/223)) ([3de5700](https://github.com/CedarLoom/directory/commit/3de570054bf2bfaa4b4aee2d9f544ea8855b7f46))
* **site:** install commands for Claude Code, Gemini and ChatGPT on skill, plugin and catalog pages ([#173](https://github.com/CedarLoom/directory/issues/173)) ([a8923d9](https://github.com/CedarLoom/directory/commit/a8923d9064d6de68661c5d457fc675510af6a6f7))
* **site:** publish an Atom feed of added items and changed scores ([#215](https://github.com/CedarLoom/directory/issues/215)) ([72a140d](https://github.com/CedarLoom/directory/commit/72a140dd2bfd5673c2127138f2aa8216e29ba9a5))
* **site:** show the list as item cards and the item facts in a sidebar ([#160](https://github.com/CedarLoom/directory/issues/160)) ([78e1d4a](https://github.com/CedarLoom/directory/commit/78e1d4aa1c798889e08f71868994243461bfe2c7))
* **site:** show the makers' items in a front page tile ([#207](https://github.com/CedarLoom/directory/issues/207)) ([4047198](https://github.com/CedarLoom/directory/commit/4047198e728ea5838216bbadd6d24d2564943f72))
* **site:** show the makers' plugin as one card beside the intro ([#211](https://github.com/CedarLoom/directory/issues/211)) ([0d5d481](https://github.com/CedarLoom/directory/commit/0d5d481abde86f5ac380bf3ea16860381acddd90))
* **site:** show whether an item runs code and filter the list by it ([#162](https://github.com/CedarLoom/directory/issues/162)) ([7a19a26](https://github.com/CedarLoom/directory/commit/7a19a26c9f8ee561155966d945cb0f371d8f62fa))
* **site:** stack the list rows on a phone ([#159](https://github.com/CedarLoom/directory/issues/159)) ([f3dbb2f](https://github.com/CedarLoom/directory/commit/f3dbb2ff9654f412b073de3077a632e0109313c6))
* **site:** take the shared CedarLoom tokens and make a design pass over every page ([#164](https://github.com/CedarLoom/directory/issues/164)) ([99a020e](https://github.com/CedarLoom/directory/commit/99a020efdad3af00a5dd5ce00322664b92475a81))
* **site:** the shared CedarLoom top bar and a sidebar of the Directory's pages ([#181](https://github.com/CedarLoom/directory/issues/181)) ([22e1118](https://github.com/CedarLoom/directory/commit/22e111841fdbe9d5d2210677c4aa3e6d381420c2))


### Bug Fixes

* **collector:** an escaped table pipe is no download argument for pipe-to-shell ([#208](https://github.com/CedarLoom/directory/issues/208)) ([805a5ba](https://github.com/CedarLoom/directory/commit/805a5ba0fe0d10e67ca056b8ce8bb9fb52dfa696))
* **collector:** catch process substitution, bash -c, iex and wrapped pipes in the pipe-to-shell flag ([#221](https://github.com/CedarLoom/directory/issues/221)) ([eb6dfd0](https://github.com/CedarLoom/directory/commit/eb6dfd06ce8d1eab4c4af2fa8ea347a8bc2bda14))
* **collector:** fill the skill places in turns by repository ([#182](https://github.com/CedarLoom/directory/issues/182)) ([e1ea633](https://github.com/CedarLoom/directory/commit/e1ea633eea382aae07229b73e1f8c890a9c48d7f))
* **collector:** log and count dropped summary rules and replace exact safe characters ([#188](https://github.com/CedarLoom/directory/issues/188)) ([7abaacd](https://github.com/CedarLoom/directory/commit/7abaacdc9b64486d690d3a29647e51d7455a2e66))
* **collector:** order removals and writes in a publish and refuse writes through a linked folder ([#174](https://github.com/CedarLoom/directory/issues/174)) ([7e977b3](https://github.com/CedarLoom/directory/commit/7e977b398ee8cd97d6ca299c06131c70ad40fbd4))
* **collector:** read a NOASSERTION root license file once and name the items below it ([#172](https://github.com/CedarLoom/directory/issues/172)) ([13ecc98](https://github.com/CedarLoom/directory/commit/13ecc9885c5d1041b34baef2ad478d6106820d9d))
* **collector:** read repository facts 25 repositories a query ([#224](https://github.com/CedarLoom/directory/issues/224)) ([d986011](https://github.com/CedarLoom/directory/commit/d98601153c5e124f332a62f646cb16b3b6ec4a82))
* **collector:** refuse case-only and cross-kind id collisions ([#152](https://github.com/CedarLoom/directory/issues/152)) ([e86c905](https://github.com/CedarLoom/directory/commit/e86c9057e7bb7089479e835468bcab30f8342420))
* **collector:** set aside a copyright notice wrapped onto up to three more lines ([#170](https://github.com/CedarLoom/directory/issues/170)) ([5c39b64](https://github.com/CedarLoom/directory/commit/5c39b64138e2ef3ba50b51a636ec2f7cd34ed73c))
* **collector:** shared plugin folders get one license, and entries credit listed agents and output styles ([#180](https://github.com/CedarLoom/directory/issues/180)) ([5659f54](https://github.com/CedarLoom/directory/commit/5659f54f4f2c22a65a9e67d761bfa5ff7ed762e3))
* **collector:** stop on a query-wide GraphQL error, and name manifest workflow paths on the method page ([#178](https://github.com/CedarLoom/directory/issues/178)) ([513111e](https://github.com/CedarLoom/directory/commit/513111efcaeff037298f7365745ef7c510586584))
* **collector:** take a root plugin's name, ref and pin from its own marketplace entry ([#153](https://github.com/CedarLoom/directory/issues/153)) ([2213bcb](https://github.com/CedarLoom/directory/commit/2213bcb90c391d507b15db36ecf535a8c2be1702))
* **contracts:** count an archive with a SHA-256 and an npm package with an appended exact version as pinned ([#156](https://github.com/CedarLoom/directory/issues/156)) ([48bc9ce](https://github.com/CedarLoom/directory/commit/48bc9ceebad8ec9c4adc3b8c29e87a16af72854e))
* count the method page's rubric chunks, leave artifact headroom, refuse points beside a closed gate ([#179](https://github.com/CedarLoom/directory/issues/179)) ([b423b3f](https://github.com/CedarLoom/directory/commit/b423b3f36cea4ffcdeab23fd1a8f5f25985654a3))
* label correction and removal reports cl:triage ([#169](https://github.com/CedarLoom/directory/issues/169)) ([5ea36e5](https://github.com/CedarLoom/directory/commit/5ea36e578784ba7aa2f835c57ab6abcb760c7bb8))
* **rubrics:** plugin rubric 1.4.0 and marketplace rubric 1.1.0 for the changed pin checks ([#176](https://github.com/CedarLoom/directory/issues/176)) ([75ad42f](https://github.com/CedarLoom/directory/commit/75ad42f9b46a6ef427eedc2cb4327627bda9fc8b))
* **site:** Mantine styles in their order, search above the filters, bold card names, no empty tiles and a titled not-found page ([#185](https://github.com/CedarLoom/directory/issues/185)) ([177db1f](https://github.com/CedarLoom/directory/commit/177db1f7a362ad43fa94cd1b577143f7f8265b8a))
* **site:** the top bar names Workflow, from the shared site list ([#183](https://github.com/CedarLoom/directory/issues/183)) ([fc9a2f5](https://github.com/CedarLoom/directory/commit/fc9a2f50887433e1ca5d61040be80aa0325ae5c6))

## [0.2.0](https://github.com/CedarLoom/directory/compare/v0.1.0...v0.2.0) (2026-12-04)


### Features

* **site:** show how serious each safety flag is ([#96](https://github.com/CedarLoom/directory/issues/96)) ([a8c8ba0](https://github.com/CedarLoom/directory/commit/a8c8ba0f4cfd18482c4db80c84729fee2d5d0fe1))


### Bug Fixes

* **collector:** flag runners behind prefixes, joined quotes and variable programs in the pin check ([#135](https://github.com/CedarLoom/directory/issues/135)) ([3498f4f](https://github.com/CedarLoom/directory/commit/3498f4f8b9cfb6937adc1fed1c125ff8be180027))
* **collector:** key a renamed repository by its current name ([#126](https://github.com/CedarLoom/directory/issues/126)) ([0410b3d](https://github.com/CedarLoom/directory/commit/0410b3d519113c83593e94164af1853ea3a4bc96))
* **collector:** read hook facts only from handled keyword events ([#139](https://github.com/CedarLoom/directory/issues/139)) ([522aa51](https://github.com/CedarLoom/directory/commit/522aa51b0e52f0e8f034282f2569ce31ef592b4d))
* **collector:** tighten the license notice holder rules ([#140](https://github.com/CedarLoom/directory/issues/140)) ([ef7437e](https://github.com/CedarLoom/directory/commit/ef7437e4909748379f325c6360c11fe095e54a75))
* **collector:** time out requests, bound a run's retry waits and retry network errors ([#134](https://github.com/CedarLoom/directory/issues/134)) ([7d9bc3f](https://github.com/CedarLoom/directory/commit/7d9bc3f2561c4be76d58818131b65c5d98f62e6d))

## 0.1.0 (2026-12-02)


### ⚠ BREAKING CHANGES

* license under MIT ([#63](https://github.com/CedarLoom/directory/issues/63))
* remove compatibility and dead code ([#62](https://github.com/CedarLoom/directory/issues/62))

### Features

* **collector:** add a command that hashes an exclusion id ([#13](https://github.com/CedarLoom/directory/issues/13)) ([7aea73a](https://github.com/CedarLoom/directory/commit/7aea73a02816c624f4e7b9a7e97be16cf26a44bb))
* **collector:** add the collector core and the marketplace adapters ([#2](https://github.com/CedarLoom/directory/issues/2)) ([543aa28](https://github.com/CedarLoom/directory/commit/543aa2806a89a249471a1ea6f53c4a3cebf4e5d9))
* **collector:** component names, requested tools and Codex support for plugins and skills ([#98](https://github.com/CedarLoom/directory/issues/98)) ([41138f4](https://github.com/CedarLoom/directory/commit/41138f47ecc8c1d72b585b1c81b5de4497aada4c))
* **collector:** follow plugin manifest component paths ([#40](https://github.com/CedarLoom/directory/issues/40)) ([0a3cd05](https://github.com/CedarLoom/directory/commit/0a3cd05547907c203465fbf7ae080f78528c7b30))
* **collector:** generated summaries for item pages ([#97](https://github.com/CedarLoom/directory/issues/97)) ([d7dd4c1](https://github.com/CedarLoom/directory/commit/d7dd4c1206c4e8af1cdc4e728744b1be7ecd465b))
* **collector:** list the makers' own items outside the places of each kind ([#105](https://github.com/CedarLoom/directory/issues/105)) ([8cb18c1](https://github.com/CedarLoom/directory/commit/8cb18c1082dee4950f76c2fe96c22d970b44ef61))
* **collector:** list up to 300 skills, at most a few per repository ([#99](https://github.com/CedarLoom/directory/issues/99)) ([d3fc3cb](https://github.com/CedarLoom/directory/commit/d3fc3cb815ea29c75fef9ff63abdea572e7d482b))
* **collector:** MCP Registry adapter, hook and output-style kinds ([#4](https://github.com/CedarLoom/directory/issues/4)) ([e39cc74](https://github.com/CedarLoom/directory/commit/e39cc744301e9cb2d877e4c01bfcc6878b7ec1de))
* **collector:** name a folder license file by its SPDX template ([#22](https://github.com/CedarLoom/directory/issues/22)) ([92416b5](https://github.com/CedarLoom/directory/commit/92416b5e5e52a46b6c6a41dd340a1c873d0a8ba6))
* **collector:** name root license files GitHub cannot name, wrapped notices and license names ([#29](https://github.com/CedarLoom/directory/issues/29)) ([e205a74](https://github.com/CedarLoom/directory/commit/e205a74414517ea511f28123d68113d916141e88))
* **collector:** validate and publish steps of the scheduled refresh ([#7](https://github.com/CedarLoom/directory/issues/7)) ([d382c0d](https://github.com/CedarLoom/directory/commit/d382c0da2c996564270d2065a35ea3a23041c85a))
* **contracts:** add record schemas, JSON Schemas and content hash ([#1](https://github.com/CedarLoom/directory/issues/1)) ([565c1f1](https://github.com/CedarLoom/directory/commit/565c1f1f0bc0812bc30b13f2f5aa9c3eb9cb6390))
* mark score history entries that a measurement error produced ([#93](https://github.com/CedarLoom/directory/issues/93)) ([a0c7a31](https://github.com/CedarLoom/directory/commit/a0c7a313350eb303ec7d12546b32e22946e1f88e))
* read GitHub facts into the first records with weekly star snapshots ([#3](https://github.com/CedarLoom/directory/issues/3)) ([6451bbf](https://github.com/CedarLoom/directory/commit/6451bbfc9fba9a23cb6b087e8355a5c4e6e873f4))
* remove compatibility and dead code ([#62](https://github.com/CedarLoom/directory/issues/62)) ([fac00b8](https://github.com/CedarLoom/directory/commit/fac00b827aad2e3a0bda5766ff7767aacb413cc5))
* **scoring:** flag MCP headers helpers and mod modules in hooks files ([#60](https://github.com/CedarLoom/directory/issues/60)) ([c8caecf](https://github.com/CedarLoom/directory/commit/c8caecf1185dc57a1e65e1e12fc317c4ad521e36))
* **scoring:** flag plugin monitors, LSP servers and mods, and gate token cost on content ([#19](https://github.com/CedarLoom/directory/issues/19)) ([0d2fe98](https://github.com/CedarLoom/directory/commit/0d2fe98a5d74efe090269258f29c037ad423e3e5))
* **scoring:** flag plugin workflow code ([#49](https://github.com/CedarLoom/directory/issues/49)) ([02bcd47](https://github.com/CedarLoom/directory/commit/02bcd47413b744a3285a2a8a117acb0e40a96ebb))
* **scoring:** rubrics 1.0.0, the scorer and score histories ([#5](https://github.com/CedarLoom/directory/issues/5)) ([647a2b6](https://github.com/CedarLoom/directory/commit/647a2b602533667140225e24b3bcd662f9ddf8aa))
* show one-plugin marketplaces as plugins and the rest as catalogs ([#111](https://github.com/CedarLoom/directory/issues/111)) ([7c83a04](https://github.com/CedarLoom/directory/commit/7c83a046089d91140cd219dafce321f925f301a8))
* **site:** author and repository beside each item, whole row opens the item ([#95](https://github.com/CedarLoom/directory/issues/95)) ([4b1da3d](https://github.com/CedarLoom/directory/commit/4b1da3de8f32c9baa073fed8bc4ceb9745f219be))
* **site:** build the Directory site to static files ([#6](https://github.com/CedarLoom/directory/issues/6)) ([7148d36](https://github.com/CedarLoom/directory/commit/7148d367325866cab2c59fe76672ffd0633e684d))
* **site:** deploy to GitHub Pages with previews and a repository link ([#66](https://github.com/CedarLoom/directory/issues/66)) ([868a8dc](https://github.com/CedarLoom/directory/commit/868a8dcaf87fe1e4ac9e93e896c874f67863c897))
* **site:** explain closed gates, load rubrics on demand and measure the artifact unpacked ([#28](https://github.com/CedarLoom/directory/issues/28)) ([3df0ce9](https://github.com/CedarLoom/directory/commit/3df0ce9a3ad861d8855a65fb0f839888377ad967))
* **site:** front page ([#101](https://github.com/CedarLoom/directory/issues/101)) ([160b636](https://github.com/CedarLoom/directory/commit/160b6369c6802a70a3543dec4ba90d3590d9a94a))
* **site:** most important facts at a glance, a plain score explanation, fit hidden until assessed ([#78](https://github.com/CedarLoom/directory/issues/78)) ([cd5ed88](https://github.com/CedarLoom/directory/commit/cd5ed8895d8a25312b8767bc95eaf3a120ccd45d))
* **site:** take the CedarLoom palette, font, logo and site links ([#114](https://github.com/CedarLoom/directory/issues/114)) ([d22279c](https://github.com/CedarLoom/directory/commit/d22279c2735a4bcc0a101e4d110559f295e444eb))


### Bug Fixes

* **ci:** refresh publishes only on top of the data it validated ([#81](https://github.com/CedarLoom/directory/issues/81)) ([68128ee](https://github.com/CedarLoom/directory/commit/68128ee4b57784d59ed15e751447073b20bfb991))
* clear the docgen audit advisories and floor the vanished-items rule ([#90](https://github.com/CedarLoom/directory/issues/90)) ([5ac56cb](https://github.com/CedarLoom/directory/commit/5ac56cb7891ef243839ffcb8f30f08fc1043e3c9))
* **collector:** apply a plugin's withheld license to its items and count manifest licenses like the skill field ([#20](https://github.com/CedarLoom/directory/issues/20)) ([6a6a1b5](https://github.com/CedarLoom/directory/commit/6a6a1b570e6885b599aa9ee57c25377d1e497cd6))
* **collector:** cap author-keyed record fields and refuse oversized items before selection ([#16](https://github.com/CedarLoom/directory/issues/16)) ([b71a698](https://github.com/CedarLoom/directory/commit/b71a69887c65b35fb112cf6ed01761403a8d20a1))
* **collector:** carry plugin manifest licenses to the items they hold ([#38](https://github.com/CedarLoom/directory/issues/38)) ([027525d](https://github.com/CedarLoom/directory/commit/027525d636b1293b6056584fb53d6c406b6eb170))
* **collector:** class SPDX expressions, earlier license versions and withheld licenses ([#11](https://github.com/CedarLoom/directory/issues/11)) ([08511fb](https://github.com/CedarLoom/directory/commit/08511fbbbe0caad80be0f4a3efb0e6cb65c092e6))
* **collector:** count only handled keyword hook events and refill free kinds without a bound ([#24](https://github.com/CedarLoom/directory/issues/24)) ([9d1fb90](https://github.com/CedarLoom/directory/commit/9d1fb9011eb5eb1d4f0b742d1643b12f2ef07942))
* **collector:** find plugin items at manifest paths and count each once ([#47](https://github.com/CedarLoom/directory/issues/47)) ([23eb0c1](https://github.com/CedarLoom/directory/commit/23eb0c10e038b3990522a24bca3521e46dd7e09c)), closes [#44](https://github.com/CedarLoom/directory/issues/44)
* **collector:** give each place one id and credit shared plugin folders by listing ([#39](https://github.com/CedarLoom/directory/issues/39)) ([eeecd6d](https://github.com/CedarLoom/directory/commit/eeecd6d40b386da6f67c45371dabce54b91094ae))
* **collector:** keep the stale cleanup inside the data folder and write the index last ([#25](https://github.com/CedarLoom/directory/issues/25)) ([23fcd71](https://github.com/CedarLoom/directory/commit/23fcd71d60ad70b97715d0c2f8caefe074b19c82))
* **collector:** keyed exclusions, retention for kept files, data license and request forms ([#10](https://github.com/CedarLoom/directory/issues/10)) ([a2d8e22](https://github.com/CedarLoom/directory/commit/a2d8e2292d312ead0b127c56b6e5f35d06f05a7c))
* **collector:** read compound shell lines, more shells and bundled options in the pin check ([#26](https://github.com/CedarLoom/directory/issues/26)) ([e94dd05](https://github.com/CedarLoom/directory/commit/e94dd0566574a8c1e8c2006151a4d339bc85006a))
* **collector:** read runners behind shell wrappers and uv run --with, count only secrets without a default ([#18](https://github.com/CedarLoom/directory/issues/18)) ([e02e6d5](https://github.com/CedarLoom/directory/commit/e02e6d53103d4e442afd123d09ef63cb1255bd67))
* **collector:** read the whole MCP Registry on every run ([#94](https://github.com/CedarLoom/directory/issues/94)) ([fd59516](https://github.com/CedarLoom/directory/commit/fd595165ee2c2e110f07ad361836ae53d388042e))
* **collector:** refuse only the plugin whose component folder read fails ([#48](https://github.com/CedarLoom/directory/issues/48)) ([ad15c3d](https://github.com/CedarLoom/directory/commit/ad15c3d352d5646cb2958c2059d27138dc8269fb))
* **collector:** remove a popularity file only with its repository ([#14](https://github.com/CedarLoom/directory/issues/14)) ([28d2ea5](https://github.com/CedarLoom/directory/commit/28d2ea5970d5e6d9cae4a0cd69e18a5072edc5bb))
* **collector:** remove dropped files on publish and refuse a kind that lost too many items ([#8](https://github.com/CedarLoom/directory/issues/8)) ([dcfc625](https://github.com/CedarLoom/directory/commit/dcfc6252f0d0f5135f07855b65ba722c65e12ecd))
* **collector:** retry a GraphQL answer whose body is not JSON ([#123](https://github.com/CedarLoom/directory/issues/123)) ([a4544be](https://github.com/CedarLoom/directory/commit/a4544bee889a0c6877eb36500535173c6a33bb0f))
* **collector:** retry summary requests that time out or ask for a wait ([#113](https://github.com/CedarLoom/directory/issues/113)) ([4471538](https://github.com/CedarLoom/directory/commit/447153847e6c20d709ee8739380501c08a088c80))
* **collector:** withheld licenses, one SPDX spelling and listed exception ids ([#15](https://github.com/CedarLoom/directory/issues/15)) ([51eebdc](https://github.com/CedarLoom/directory/commit/51eebdc6477ff58e45fd590ccbfaa418340a2c2b))
* **directory:** summary follow-ups from the [#97](https://github.com/CedarLoom/directory/issues/97) review ([#109](https://github.com/CedarLoom/directory/issues/109)) ([ead6434](https://github.com/CedarLoom/directory/commit/ead64344decf8ba6e0ea667c55fb3035965ede6c))
* set the start label to cl:ready-for-agent ([#119](https://github.com/CedarLoom/directory/issues/119)) ([b14669f](https://github.com/CedarLoom/directory/commit/b14669fb509b0aa9da3d091f6b1bdbe6bc49be01))
* **site:** ship the Inter font license text ([#59](https://github.com/CedarLoom/directory/issues/59)) ([5248425](https://github.com/CedarLoom/directory/commit/52484256fbf5e516596a76c27974aa28dd59a587))
* state license facts and the maker's own interest fairly ([#9](https://github.com/CedarLoom/directory/issues/9)) ([bfed615](https://github.com/CedarLoom/directory/commit/bfed6154d816277f430f351826240778826135b5))
* take a manifest license over an unnamed root license file and check workspace dependency licenses ([#21](https://github.com/CedarLoom/directory/issues/21)) ([aa3866b](https://github.com/CedarLoom/directory/commit/aa3866b49b2c3f3e558c2839969da4d6be1537f4))
* write data files atomically and guard released rubrics in the lock ([#17](https://github.com/CedarLoom/directory/issues/17)) ([6092ebc](https://github.com/CedarLoom/directory/commit/6092ebc76a872d66474941b56882e653e6a6c029))


### Miscellaneous Chores

* license under MIT ([#63](https://github.com/CedarLoom/directory/issues/63)) ([1e9e2ad](https://github.com/CedarLoom/directory/commit/1e9e2ad33c0dca0fb34eff6eba68389d026dc0bf))
