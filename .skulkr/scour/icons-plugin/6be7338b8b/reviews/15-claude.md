# icons-plugin blind review (e16ed8dc25)

## App-mode buildEnd settles the catalog even when the build already failed, so its own error can replace the real one
- where: packages/icons-plugin/src/index.ts:215 (buildEnd)
- scenario: an app build where a module fails to load or transform (a syntax error, an unresolved import). Rollup and rolldown still call `buildEnd(error)` and then rethrow the original error, but only if `buildEnd` doesn't throw first. `buildEnd` ignores its error argument and runs `catalog.settle(this)` on a partial record. If any recorded module names a ref whose table would have come from a module the aborted build never reached, settle fails with "no package in this build provides the icon namespace …" or "icon … is not in …'s table". That error replaces the real cause. It should skip settling (and the `keep` pruning) when `buildEnd` receives an error.
- evidence: read (index.ts buildEnd; rollup's build catch path calls the `buildEnd` hook with the error before it rethrows)
- severity: low
- fix: packages/icons-plugin/src/index.ts
- size: line
- cause: buildEnd ignores its error argument
- confidence: likely

## In dev, a farther node_modules copy of a package overrides the glyphs of the nearer copy the app actually loads
- where: packages/icons-plugin/src/tables.ts:134 (reachableTables), with packages/icons-plugin/src/catalog.ts:57 (add)
- scenario: `reachableTables` walks from the app root upward and pushes each `node_modules` level's tables in that order, nearest first. `configResolved` feeds them to `catalog.add`, which merges a table of the same namespace and owner as `{ ...held.icons, ...table.icons }`, so the later one wins. Suppose npm nests a different version of an icon-bearing package in `apps/x/node_modules` (the one the app imports) while another version sits in the root `node_modules`. Every glyph name the two versions share is then served from the root copy, which the app does not use. Node resolution picks the nearest copy, so the nearest table should win: add tables farthest first, or skip a namespace and owner already taken from a nearer level. The build path doesn't have this problem, because it reads only the packages of the modules it actually transformed.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/tables.ts, packages/icons-plugin/src/index.ts
- size: function
- cause: later-wins merge applied in nearest-first walk order
- confidence: likely

## A dynamic `import()` of an icons.gen module is neither followed nor warned about, so its glyphs silently miss a trimmed build
- where: packages/icons-plugin/src/rewrite.ts:57 (rewriteIconCalls)
- scenario: `const { icon } = await import('./icons.gen'); icon('undo')` in an app-mode module. The import scan reads only top-level `ImportDeclaration`, `ExportAllDeclaration` and `ExportNamedDeclaration` nodes. The call is never rewritten, no ref is collected, and the virtual module's used variant drops `ns:undo` without a word. The rewrite does warn "is not followed … their glyphs can miss a trimmed build" for namespace imports, default imports and re-exports of the same module. An `ImportExpression` whose source is an icons.gen specifier should get the same warning.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/rewrite.ts, packages/icons-plugin/src/scope.ts
- size: function
- cause: only static module syntax is checked for unfollowed forms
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
