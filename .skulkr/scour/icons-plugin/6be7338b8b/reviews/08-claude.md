## buildEnd prunes and settles even when the build failed, losing cached modules' uses in watch mode and masking the real error
- where: packages/icons-plugin/src/index.ts:209 (buildEnd)
- scenario: rollup/vite `--watch`, app or library mode. A rebuild fails partway (a syntax error in one module, a failed resolve). `buildEnd(error)` still runs: `getModuleIds()` lists only the modules loaded before the failure, so `catalog.keep(live)` / `library.keep(live)` delete the recorded uses of every module not reached yet. On the next good rebuild rollup reuses its cached transforms for those unchanged modules, so `transform` never runs for them again and their refs and gens never return. In app mode the USED variant then lacks their glyphs, or `settle` fails with "no package in this build provides the icon namespace…". In library mode `renderChunk` stops re-annotating their refs and `stripped` no longer looks for them. Separately, in a one-shot build that failed, `catalog.settle(this)` runs on the partial module set and can throw its own "icon … is not in …'s table" / "no package provides" error in place of the real failure. Expected: when `buildEnd` receives an error, skip `keep` and `settle`.
- evidence: read (rollup passes the error to `buildEnd`, and its watcher keeps the last good build's module cache after a failed build)
- severity: medium
- size: line
- cause: buildEnd ignores its error argument
- confidence: likely

## workspacePackageDirs reads only plain paths and `dir/*`, silently dropping every other workspace pattern
- where: packages/icons-plugin/src/tables.ts:96 (workspacePackageDirs)
- scenario: a root `package.json` with `"workspaces": ["packages/**"]`, `["packages/*/"]`, `["libs/ui-*"]` or a negation `"!packages/legacy"`. Every pattern that does not end in exactly `/*` goes through `join(rootDir, pattern)` as a literal path, fails the `package.json` existence filter and is dropped. The negation is ignored, so the package it excludes still comes in through `packages/*`. In dev, `reachableTables` then misses those workspace packages' source tables, and a `virtual:weasel-icons/<ns>` request that loads before any module reveals the table fails with "names no custom variant and no icon namespace". A pnpm workspace (`pnpm-workspace.yaml`, no `workspaces` field) is never seen as a root either, so the walk continues past it into the parent checkout's `node_modules`: the case the `reachableTables` docstring says the stop exists to prevent.
- evidence: read
- severity: low
- size: function
- cause: hand-rolled glob covers only `dir/*`
- confidence: sure

## Dev reads every reachable table up front and fails on a namespace clash that the build never meets
- where: packages/icons-plugin/src/index.ts:218 (configResolved)
- fix: packages/icons-plugin/src/index.ts, packages/icons-plugin/src/catalog.ts
- scenario: `node_modules` (or the workspace) holds two packages whose tables claim the same namespace with different owners, and the app imports only one of them. `vite build` takes in only the tables of packages its modules reach (`settle` → `tablesFrom`), so it succeeds. `vite dev` / vitest runs `catalog.add` on every table from `reachableTables(config.root)` in `configResolved`, and `add` throws "the icon namespace … is claimed by both …", so the dev server refuses to start. The same clash gets two answers depending on the command.
- evidence: read
- severity: low
- size: function
- cause: dev's eager table scan applies the conflict rule to unused packages
- confidence: likely

## A table caught mid-rewrite fails the transform in dev, while the watcher's read of the same file tolerates it
- where: packages/icons-plugin/src/tables.ts:10 (tableBeside)
- fix: packages/icons-plugin/src/tables.ts, packages/icons-plugin/src/index.ts
- scenario: while the dev server runs, the icon generator rewrites `icons.table.json`, and a module importing that `icons.gen` is transformed in the same moment (an HMR edit, or the full reload that `invalidateVariants` sends). `transform` → `tablesFrom` → `tableBeside` → `JSON.parse` on a truncated file throws, and the module errors in the browser. `watchTables` reads the same file and catches failures (it ignores ENOENT and logs anything else). The two read paths answer one question differently; the transform path should skip an unreadable table the same way, since the watcher's change event delivers the finished one.
- evidence: read
- severity: low
- size: function
- cause: unguarded JSON.parse on a file being regenerated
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
