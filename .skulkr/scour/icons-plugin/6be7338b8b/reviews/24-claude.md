# Findings: icons-plugin

## A dev server misses the icon tables of transitive dependencies under pnpm or a nested install
- where: packages/icons-plugin/src/tables.ts:207 (reachableTables)
- scenario: an app installed with pnpm (its default isolated layout) depends on `@weasel-js/labkit`, whose own dependency ships a table for another namespace. Only the app's direct dependencies are in `node_modules/`; the rest sit under `node_modules/.pnpm/…`, which the walk skips (`d.startsWith('.') ? []`), and a package's own dependencies are never followed. vite pre-bundles the kit with esbuild, so no transform reveals the table either. In dev `virtual:weasel-icons` lacks that namespace and the kit's glyphs do not draw, while the build, which transforms those modules, ships them. A copy npm nests at `node_modules/a/node_modules/b` is missed the same way. It should follow each reached package's dependencies.
- evidence: read
- severity: medium
- size: function
- cause: walk lists top-level node_modules only, never a package's dependencies
- confidence: sure

## A rollup watch build loses a module's refs when it leaves the graph in a build that then fails
- where: packages/icons-plugin/src/index.ts:159 (buildEnd)
- scenario: under `rollup --watch` in app mode, build 1 holds `a.js`, which names `core:undo`. Build 2 drops the import of `a.js` and also names a glyph no table holds: `catalog.keep(live)` deletes `a.js`'s use, then `settle` throws. Rollup replaces its module cache only after a successful build, so it still holds `a.js`. Build 3 fixes the name and restores the import: rollup takes the transformed `a.js` from cache without calling `transform`, `record` never runs, and `core:undo` is silently left out of `virtual:weasel-icons` (its refs are not checked either). The use should be dropped only once the build succeeds, or settling should read only the live uses without deleting the others.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/index.ts, packages/icons-plugin/src/catalog.ts
- size: function
- cause: uses pruned before the build is known to succeed, while rollup's cache is not
- confidence: sure

## `import gen = require('./icons.gen')` is neither followed nor warned about
- where: packages/icons-plugin/src/gens.ts:39 (genUses)
- scenario: a `.ts` or `.cts` module holds `import gen = require('./icons.gen'); gen.icon('undo');`. The node is a `TSImportEqualsDeclaration` holding a `TSExternalModuleReference`, not a `CallExpression` or an import declaration, so `genUses` returns no use: no rewrite, no warning, and the table beside that module is not taken in. The glyph is silently missing from a trimmed build. The equivalent `const gen = require('./icons.gen')` warns, as the docs say every `require` of an icons.gen does.
- evidence: read
- severity: low
- size: line
- cause: import-equals form not enumerated
- confidence: sure

## An unreadable directory anywhere under the app root stops the dev server from starting
- where: packages/icons-plugin/src/tables.ts:101 (sourceTableFilesUnder)
- scenario: the app root holds a directory the user cannot list, such as a database container's data volume owned by another user, or one removed during the walk. `readdirSync(d)` throws EACCES (or ENOENT) out of `reachableTables`, which `configResolved` calls through `devTables.start`, so `vite` and vitest fail at startup. The `unreadable` callback passed to `reachableTables`, which exists to skip and warn, never reaches this walk. The directory should be skipped.
- evidence: read
- severity: low
- size: function
- cause: directory walk has no error path
- confidence: sure

## In dev, a namespace conflict in a declared table is reported once and then hidden
- where: packages/icons-plugin/src/dev.ts:122 (take)
- scenario: a transform meets a package outside the startup scan whose declared table claims a namespace another owner holds. `take` adds the package to `seenPackages`, then `catalog.add` fails and the transform errors. On reload, or for the package's next module, the package is no longer `fresh`, so its table is not read, the transform succeeds, and the package's glyphs are silently absent. Only an unreadable table calls `unread()`; a refused one should too, so that the error persists until it is fixed.
- evidence: read
- severity: low
- size: line
- cause: package marked seen before its tables are accepted
- confidence: sure

## Source tables read for an unbuilt package met by a transform are not watched
- where: packages/icons-plugin/src/dev.ts:115 (take)
- scenario: a dev transform meets a module of a package outside the app root and the startup scan, declaring `weaselIcons: {}` or a `table` not built yet, so `declaredTables(d).files` gives its `src/**/icons.table.json` files and `tablesFrom` takes them in. `met`, the list given to `follow`, holds only the tables beside `gens` and `declaredTables(d).built`. Unless a transformed module also imports that package's `icons.gen`, nothing watches the source table, and regenerating it changes nothing until a restart. The docs say a table a transform meets is updated while serving. `met` should include `files`.
- evidence: read
- severity: low
- size: line
- cause: only the built path is followed, not the files read
- confidence: sure

## `variants` is accepted and ignored in library mode
- where: packages/icons-plugin/src/index.ts:27 (WeaselIconsOptions)
- scenario: `weaselIcons.vite({ mode: 'library', variants: { round: { tags: ['round'] } } })` typechecks and builds, but library mode never resolves or loads a `virtual:weasel-icons` module, so the variants do nothing and importing `virtual:weasel-icons/round` is an unresolved import with no hint why. The options should be two variants, `{ mode: 'library' }` and `{ mode: 'app'; variants? }`, so the type refuses it.
- evidence: read
- severity: low
- size: design
- cause: one options type for two modes
- confidence: sure

## A `pnpm-workspace.yaml` whose `packages` flow sequence spans lines reads as no packages
- where: packages/icons-plugin/src/tables.ts:144 (pnpmWorkspacePatterns)
- scenario: `packages: [\n  'packages/*',\n  'apps/*',\n]`, valid YAML and how a formatter wraps a long list, gives `[]`: the flow regex needs `[` and `]` on one line, and the following lines do not start with `-`. The root still counts as the workspace root, so the walk stops there, and a dev server serves none of the source tables of workspace packages the app does not link directly.
- evidence: read
- severity: low
- size: function
- cause: line-based YAML reading
- confidence: sure

## The random variant marker makes source maps differ between identical builds
- where: packages/icons-plugin/src/virtual.ts:36 (variantMarker)
- scenario: an app build with source maps on. The virtual module's loaded source is `export default JSON.parse("__WEASEL_ICONS_<16 random hex digits>__:")`, and `renderChunk` replaces the marker only in the chunk's code. The map's `sourcesContent` for `\0virtual:weasel-icons` keeps the marker, so two builds of the same modules write different `.map` files, and the map shows a placeholder rather than the tables. A tag derived from the build's inputs, or a fixed source for that module in the map, would keep the output reproducible.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/virtual.ts, packages/icons-plugin/src/index.ts
- size: function
- cause: random tag reaches the output through sourcesContent
- confidence: likely

## Files read

packages/icons-plugin/src/annotate.ts
packages/icons-plugin/src/bundlers.ts
packages/icons-plugin/src/catalog.ts
packages/icons-plugin/src/collect.ts
packages/icons-plugin/src/dev.ts
packages/icons-plugin/src/gens.ts
packages/icons-plugin/src/index.ts
packages/icons-plugin/src/literal.ts
packages/icons-plugin/src/loaders.ts
packages/icons-plugin/src/namespace.ts
packages/icons-plugin/src/outputs.ts
packages/icons-plugin/src/parse.ts
packages/icons-plugin/src/pbt.fixture.ts
packages/icons-plugin/src/rewrite.ts
packages/icons-plugin/src/scope.ts
packages/icons-plugin/src/tables.ts
packages/icons-plugin/src/virtual.ts
packages/icons-plugin/src/walk.ts

<!-- done: 9 findings, files read: 18 -->
