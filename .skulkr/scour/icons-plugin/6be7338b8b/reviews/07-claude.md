# icons-plugin findings

## Dev and build answer "which tables does the app hold" two different ways: dev takes every reachable table, build only those of transformed modules
- where: packages/icons-plugin/src/index.ts:220 (configResolved), packages/icons-plugin/src/catalog.ts:80 (settle)
- scenario: an app depends on an icon-pack package (or a sibling workspace package) that no module of the app imports, and loads `virtual:weasel-icons/<that namespace>` or `/all`. In dev, `reachableTables(config.root)` adds every table in each `node_modules` up to the workspace root plus every workspace package's source tables, so the variant loads. In `vite build`, `settle` rebuilds tables only from `uses` (gens and package dirs of transformed modules), so the namespace variant fails the build with "names no custom variant and no icon namespace in this build" and `/all` silently holds fewer tables than in dev. The reverse also bites: two sibling workspace apps that share a namespace under different owners (each app's own `app` namespace, say) make every app's dev server fail to start with "claimed by both", though neither app imports the other and their builds succeed.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/index.ts, packages/icons-plugin/src/tables.ts, packages/icons-plugin/src/catalog.ts
- size: design
- cause: dev table set taken from the filesystem, build set from the module graph
- confidence: likely

## A dynamic `import()` or `require()` of an icons.gen module is neither rewritten nor warned about, so its glyphs silently miss a trimmed build
- where: packages/icons-plugin/src/rewrite.ts:55 (rewriteIconCalls)
- scenario: `const { icon } = await import('./icons.gen'); icon('undo')`. The import loops walk only top-level `ImportDeclaration` / `Export*Declaration` nodes, so `locals` stays empty and the function returns null with no warning, unlike the namespace import, default import and re-export forms, which do warn ("is not followed"). No ref is collected, `gens` gets nothing from this module, and the build's `virtual:weasel-icons` leaves out `core:undo` with no message. It should warn the way the other unfollowed forms do.
- evidence: read
- severity: low
- size: function
- cause: ImportExpression/require not considered among unfollowed forms
- confidence: sure

## reachableTables does not see a pnpm workspace root, so the walk runs past it into ancestor checkouts' node_modules
- where: packages/icons-plugin/src/tables.ts:93 (workspacePackageDirs), packages/icons-plugin/src/tables.ts:118 (reachableTables)
- scenario: a pnpm monorepo declares its workspace in `pnpm-workspace.yaml` and has no `workspaces` field in the root `package.json`. `workspacePackageDirs` returns undefined for every directory, so the loop keeps going to the filesystem root and reads every ancestor `node_modules`. That is the case the doc comment says the stop exists for: in a git worktree nested inside its main checkout, the outer checkout's packages are read after the worktree's, and `catalog.add` merges same-owner tables with the later one winning (`{ ...held.icons, ...table.icons }`), so dev serves the main checkout's glyph bodies over the worktree's.
- evidence: read
- severity: low
- size: function
- cause: workspace root detected only from package.json `workspaces`
- confidence: likely

## The dev table watcher takes in any regenerated table under the watched tree, including ones the startup scan excludes
- where: packages/icons-plugin/src/index.ts:73 (watchTables)
- scenario: when serving, `reread` adds any `icons.table.json` that changes or appears beside an icons.gen file anywhere vite watches. It skips the exclusions `sourceTablesUnder` applies at startup (this plugin's own `fixtures`, `dist`, dot-directories), and it does not check whether the build reaches the table at all. A test or generator that writes a fixture table under the root while a dev server or vitest watch runs puts that table into `virtual:weasel-icons/all` and the dev-mode used variant, or, if its namespace clashes with a held table of another owner, logs a "claimed by both" warning on every write. The watcher should apply the same filter as `reachableTables`, or only re-read tables already held.
- evidence: read
- severity: low
- size: function
- cause: watcher and startup scan filter tables differently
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
