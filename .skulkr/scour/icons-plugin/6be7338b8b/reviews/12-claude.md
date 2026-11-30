# icons-plugin findings

## Dev server start (and dev `/all`) takes in every workspace package's source tables, so a namespace clash in a package the app never imports fails dev but not build
- where: packages/icons-plugin/src/tables.ts:110 (reachableTables), packages/icons-plugin/src/index.ts:221 (configResolved)
- scenario: Take a workspace holding two apps, `apps/a` and `apps/b`, each with its own `icons.gen.ts` declaring `scopedIcon<never>('my-app')` as the README suggests. `vite` in `apps/a` calls `reachableTables`, which adds the source tables of every workspace package (line 110), `apps/b`'s included. `catalog.add` then throws "the icon namespace "my-app" is claimed by both a and b" from `configResolved`, so the dev server never starts. `vite build` of the same app succeeds, because `settle` only reads tables reached by modules in the build. Without a clash, dev's `virtual:weasel-icons/all` and custom variants still list glyphs from packages the app does not depend on, while the build's lists do not. Dev and build give two different answers to which tables the app has. The same holds for any test fixture under the root or a workspace package (`sourceTablesUnder` excludes only this plugin's own fixtures).
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/tables.ts
- size: function
- cause: dev table discovery is not scoped to the app's dependencies
- confidence: likely

## A watch build never rebuilds when only an icons.table.json changes, so glyph edits ship stale
- where: packages/icons-plugin/src/index.ts:173 (transform), packages/icons-plugin/src/catalog.ts:83 (settle)
- scenario: Run `vite build --watch` (or rollup/rolldown watch) in app mode, then regenerate icons so that only a glyph's SVG body in `icons.table.json` changes; `icons.gen.ts` stays the same because no names changed. The table is read with `readFileSync` (`tableBeside`, `declaredTables`) and is never registered with `this.addWatchFile`, so the watcher does not see the change and nothing rebuilds. The output keeps the old glyph until some unrelated file changes. Dev covers this case with `watchTables`; the watch build has nothing equivalent.
- evidence: read (no `addWatchFile` anywhere in the package)
- severity: low
- fix: packages/icons-plugin/src/index.ts
- size: line
- cause: table files not added as watch dependencies
- confidence: likely

## reachableTables does not recognize a pnpm workspace root, so the walk goes past it into an enclosing checkout's node_modules
- where: packages/icons-plugin/src/tables.ts:85 (workspacePackageDirs), packages/icons-plugin/src/tables.ts:100 (reachableTables)
- scenario: Take an app in a pnpm workspace (a `pnpm-workspace.yaml`, no `workspaces` field in package.json) checked out as a git worktree inside its main checkout. `workspacePackageDirs` returns `undefined` at the real workspace root, so the loop keeps going up and reads the main checkout's `node_modules`. The docstring says this is exactly what the stop exists to prevent. Older built tables there merge with the current ones (`{...held.icons, ...table.icons}`) or clash on owner. Workspace packages that are not linked into `node_modules` also lose their source tables in dev.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/tables.ts
- size: function
- cause: only package.json `workspaces` treated as a workspace root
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

<!-- done: 3 findings, files read: 12 -->
