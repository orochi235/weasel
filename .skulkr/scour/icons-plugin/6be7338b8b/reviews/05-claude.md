## reachableTables only recognizes a workspace root by an npm/yarn `workspaces` field holding literal or `dir/*` patterns
- where: packages/icons-plugin/src/tables.ts:96 (workspacePackageDirs), packages/icons-plugin/src/tables.ts:127 (reachableTables)
- scenario: an app in a pnpm workspace (packages listed in `pnpm-workspace.yaml`, no `workspaces` in the root package.json) runs `vite` in dev. `workspacePackageDirs` returns undefined at the real root, so the walk does not stop there: it climbs to the filesystem root and takes in the tables of every package in every ancestor `node_modules`, which is exactly what the docstring says must not happen (a worktree nested in a main checkout gets the main checkout's packages, whose tables can be stale or carry another owner for a namespace and fail `catalog.add` with "claimed by both"). Likewise a `workspaces` pattern such as `packages/**` or `apps/*/*` names no directory through `join`, so those packages' source tables are skipped while the walk still stops.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/tables.ts
- size: function
- cause: workspace detection reads only package.json `workspaces`, globs beyond `/*` unexpanded
- confidence: likely

## settle reports an unqualified annotated ref as a missing namespace named after the whole ref
- where: packages/icons-plugin/src/catalog.ts:84 (iconCatalog.settle)
- scenario: a module (or a library's dist) carries `/* @icon */ 'undo'` with no namespace. `splitIconRef('undo')` is undefined, and the build fails with `no package in this build provides the icon namespace "undo"`, pointing the user at a namespace that does not exist instead of saying the ref is not qualified.
- evidence: read
- severity: low
- size: line
- cause: one message serves both the unqualified-ref and missing-namespace cases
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

<!-- done: 2 findings, files read: 12 -->
