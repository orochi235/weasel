## reachableTables walks past a project root that has no `workspaces` field, merging an enclosing checkout's tables over the app's own
- where: packages/icons-plugin/src/tables.ts:113 (reachableTables)
- scenario: the docstring says the walk stops at the workspace root, so it never reaches the main checkout around a nested git worktree. But it only stops at a directory whose package.json has a `workspaces` field. A pnpm monorepo (its workspace is declared in `pnpm-workspace.yaml`) and a single-package app have no such field, so the walk keeps climbing to the filesystem root. Take a pnpm worktree nested in its main checkout. Dev's `configResolved` first adds the worktree's source tables, then the main checkout's `node_modules` packages. Their symlinks resolve to the main checkout's sources through `packageTables`. These have the same namespace and owner, so `catalog.add` merges them as `{ ...held.icons, ...table.icons }` and the outer checkout's glyph bodies win. Dev then serves the main checkout's glyphs in place of the ones being edited in the worktree. The walk should stop at the first directory that roots a workspace in any form, or at the app's own package root.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/tables.ts
- size: function
- cause: workspace root detected only by the npm/yarn `workspaces` field
- confidence: likely

## workspacePackageDirs drops every workspace pattern except a plain path or `dir/*`
- where: packages/icons-plugin/src/tables.ts:96 (workspacePackageDirs)
- scenario: npm and yarn both accept globs in `workspaces`. With `"workspaces": ["packages/**"]` or `["apps/*/"]`, the pattern goes through `join(rootDir, pattern)`, which gives a literal path with no package.json, so the filter drops it. Dev's `reachableTables` then reads no workspace package's source tables. The only tables it gets are the ones reached through root `node_modules` symlinks, and only if the package manager hoisted a link for that package. A negated entry (`!packages/x`) is likewise joined as a path rather than excluding anything.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/tables.ts
- size: function
- cause: hand-rolled glob subset
- confidence: sure

## Library renderChunk annotates a ref literal sitting in a JSX attribute, producing invalid JSX in a jsx-preserving build
- where: packages/icons-plugin/src/annotate.ts:27 (annotateRefs)
- scenario: take a library built with rollup or rolldown `jsx: 'preserve'`, where one module names `core:undo` through icon() and another writes `<Button icon="core:undo" />`. `unannotated` collects the attribute's string Literal, and `prependLeft` turns it into `icon=/* @icon */ "core:undo"`. JSX does not allow that: an attribute value must be a string or an `{expression}`. The next bundler then fails to parse the library. The JSX output also has to parse, but `parseModule` reads a `.js` chunk name as plain `js`. Annotating such a literal should wrap it, as `{/* @icon */ "core:undo"}`, or skip literals whose parent is a JSXAttribute.
- evidence: read
- severity: low
- size: function
- cause: annotation inserted without regard to the literal's syntactic position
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
