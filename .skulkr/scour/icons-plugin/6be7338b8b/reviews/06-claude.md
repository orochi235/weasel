## Dev catalog lets an outer `node_modules` copy of a package override the nearer one's glyphs
- where: packages/icons-plugin/src/tables.ts:113 (reachableTables), packages/icons-plugin/src/catalog.ts:60 (iconCatalog add)
- scenario: an app with `app/node_modules/pkg` (v2, the copy Node resolves) and a hoisted `root/node_modules/pkg` (v1), both owned by `pkg`. `reachableTables` yields app's copy first, then the outer one. `add` merges same-owner tables as `{ ...held.icons, ...table.icons }`, so v1's body wins for every glyph both versions hold. The dev server then serves v1 glyphs, while the build, which reads tables beside the modules actually transformed, ships v2. The nearer copy should win, since it is the one the app resolves.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/tables.ts, packages/icons-plugin/src/index.ts
- size: function
- cause: last-added-wins merge applied to a nearest-first walk
- confidence: likely

## The walk only stops at an npm/yarn-style workspace root, so a pnpm workspace keeps climbing into ancestors' `node_modules`
- where: packages/icons-plugin/src/tables.ts:89 (workspacePackageDirs), packages/icons-plugin/src/tables.ts:122 (reachableTables)
- scenario: a pnpm monorepo declares its packages in `pnpm-workspace.yaml` and has no `workspaces` field in package.json. `workspacePackageDirs` returns `undefined` at every level, so `reachableTables` never sees a workspace root and walks to the filesystem root, reading every ancestor `node_modules`. One case is a git worktree nested inside its main checkout, which the docstring says the walk avoids. The main checkout's stale tables then get into the dev catalog, merged over the worktree's own tables (see the finding above), or failing dev start with "claimed by both" when owners differ. The same thing happens with `workspaces` patterns other than a plain path or `dir/*` (`packages/**`, `apps/*/*`), which are dropped without a word.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/tables.ts
- size: function
- cause: workspace root recognized only by package.json `workspaces`
- confidence: likely

## `buildEnd` ignores the build's error and runs `settle` anyway, which can replace the real error
- where: packages/icons-plugin/src/index.ts:212 (buildEnd)
- scenario: a module fails to load or transform (a syntax error in a file that imports a package's icons.gen), so its `ModuleUse` is never recorded and that package's table never joins the catalog. Rollup and rolldown still call `buildEnd(error)`. `settle` then fails with "no package in this build provides the icon namespace …" for a ref another module recorded, and an error thrown from `buildEnd` takes the place of the original one, so the user sees an icon error instead of the syntax error. The hook should skip `settle` when it is passed an error.
- evidence: read
- severity: low
- size: line
- cause: buildEnd's error argument unread
- confidence: likely

## A bare `icons.gen` specifier is first resolved as a path relative to the importer
- where: packages/icons-plugin/src/index.ts:43 (genFiles), packages/icons-plugin/src/index.ts:179 (transform's namespaceOf), packages/icons-plugin/src/tables.ts:131 (genFile)
- scenario: `import { icon } from '@ui/icons.gen'` (a path alias) in `src/app.ts`, where `src/@ui/icons.gen.ts` also exists (or `ui/icons.gen` next to a sibling `ui` directory). `genFile` runs `resolve(dirname(importer), spec)` on bare specifiers too, so it returns the sibling file. The bundler is consulted only when that misses, so the module gets the wrong namespace and table, while the bundler imports the aliased module. A bare specifier should go to the bundler's resolver first.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/tables.ts
- size: function
- cause: bare specifier treated as relative
- confidence: likely

## Files read
packages/icons-plugin/src/annotate.ts
packages/icons-plugin/src/bundlers.ts
packages/icons-plugin/src/catalog.ts
packages/icons-plugin/src/collect.ts
packages/icons-plugin/src/index.ts
packages/icons-plugin/src/parse.ts
packages/icons-plugin/src/pbt.fixture.ts
packages/icons-plugin/src/rewrite.ts
packages/icons-plugin/src/scope.ts
packages/icons-plugin/src/tables.ts
packages/icons-plugin/src/virtual.ts
packages/icons-plugin/src/walk.ts

<!-- done: 4 findings, files read: 12 -->
