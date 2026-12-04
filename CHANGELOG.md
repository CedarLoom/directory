# Changelog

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
