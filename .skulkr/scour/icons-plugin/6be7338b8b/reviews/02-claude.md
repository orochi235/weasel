# icons-plugin findings

## Dev load emits the variant as an object literal, so a glyph named `__proto__` becomes the prototype and disappears
- where: packages/icons-plugin/src/index.ts:226 (load)
- scenario: an app-mode dev server whose table holds a glyph `__proto__`. `load` returns `export default ${JSON.stringify(tables)};`. In that JS object literal, `"__proto__": {...}` sets the `icons` object's prototype instead of creating an own key, so `Object.hasOwn(icons, '__proto__')` is false and the glyph is missing in dev. The build path wraps the same JSON in `JSON.parse(...)` (virtual.ts `moduleFor`), which keeps it as an own key, so dev and build disagree. The package's own property tests feed `__proto__` as an icon name.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/index.ts
- size: line
- cause: object literal instead of JSON.parse
- confidence: sure

## A dynamic `import()` of an icons.gen module is not followed and draws no warning, unlike every other unfollowed form
- where: packages/icons-plugin/src/rewrite.ts:55 (rewriteIconCalls)
- scenario: a lazily loaded module writes `const { icon } = await import('./icons.gen'); icon('undo')`. Only `ImportDeclaration`, `ExportAllDeclaration` and `ExportNamedDeclaration` are inspected, so `locals` stays empty and the function returns null. No `unfollowed(...)` warning fires, though namespace imports, default imports and re-exports all get one. In app mode `core:undo` never reaches `refs`, the used variant leaves the glyph out, and the trimmed build ships without it with nothing said.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/rewrite.ts
- size: function
- cause: ImportExpression not inspected
- confidence: sure

## workspacePackageDirs reads only `dir/*` patterns and the `workspaces` field, so other workspace layouts lose their packages and the upward walk passes the workspace root
- where: packages/icons-plugin/src/tables.ts:96 (workspacePackageDirs), packages/icons-plugin/src/tables.ts:127 (reachableTables)
- scenario: (a) the root's `workspaces` is `["packages/**"]` or `["apps/*/"]`. `join(rootDir, 'packages/**')` names no directory, so the filter drops it silently and none of those packages' source tables reach the dev catalog. (b) a pnpm monorepo declares its workspace in `pnpm-workspace.yaml` and has no `workspaces` field. `workspacePackageDirs` returns undefined at the real root, so `reachableTables` keeps climbing and reads every `node_modules` above it. That is the hazard the function's docstring names (a worktree nested in another checkout), and the workspace packages' source tables are never read. In dev, a virtual module that loads before a module revealing a table fails with "names no icon namespace", or ships stale built glyphs.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/tables.ts
- size: function
- cause: glob subset hard-coded; pnpm workspace file ignored
- confidence: sure

## The dev table watcher takes in any regenerated table under the watched tree, including namespaces the app never uses
- where: packages/icons-plugin/src/index.ts:73 (watchTables)
- scenario: the dev server is rooted at a monorepo root (weasel's `dev:kit` serves from the repo root), so chokidar watches every app and package. Regenerating `apps/chart/src/icons.table.json` fires `change`, and `reread` calls `catalog.add`. That adds the `chart` namespace to a catalog whose app never imports it, so it appears in `/all` and the dev used variant, and the change triggers a full page reload. A table whose namespace collides with a held one of another owner logs a warning on every regeneration. Only tables already held, or beside a gen the build saw, should be taken in.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/index.ts
- size: function
- cause: watcher not limited to held namespaces / seen gens
- confidence: likely

## settle reports a multi-colon ref as an unknown namespace, naming the whole ref as the namespace
- where: packages/icons-plugin/src/catalog.ts:84 (settle)
- scenario: `icon('a:b:c')` is passed through by `qualify`, since the name holds a colon, and is rewritten to `'a:b:c'`. `splitIconRef` accepts exactly one colon and returns undefined, so the build fails with `no package in this build provides the icon namespace "a:b:c"`. Namespace `a` may well be present; the real problem is a malformed ref, which the message does not say.
- evidence: read
- severity: low
- size: line
- cause: one message for two failure kinds
- confidence: sure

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

<!-- done: 5 findings, files read: 12 -->
