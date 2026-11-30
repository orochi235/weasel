## A rewritten call right after a `/` turns the rest of the line into a comment
- where: packages/icons-plugin/src/rewrite.ts:94 (rewriteIconCalls)
- scenario: source `const r = n/icon('x'); g();` (no space before the call) → the call is overwritten with `/* @icon */ 'core:x'`, giving `n//* @icon */ 'core:x'; g();`, where `//` starts a line comment that swallows the ref and `g()` with no error. The replacement should not be able to fuse with the token before it (lead with a space, as annotate.ts's own insertion effectively does not need to since it only follows literal starts).
- evidence: read
- severity: low
- size: line
- cause: replacement text starts with `/*` and is glued to the preceding token
- confidence: sure

## The workspace walk stops at a root whose `workspaces` uses any glob but a trailing `/*`, having read none of its packages
- where: packages/icons-plugin/src/tables.ts:96 (workspacePackageDirs)
- scenario: a root `package.json` with `"workspaces": ["packages/**"]` or `["apps/*/packages/*"]` (both accepted by npm and yarn) → each pattern is `join`ed literally, the path does not exist, the filter drops it, and the function returns `[]` rather than `undefined`. `reachableTables` treats that as "found the workspace root" and returns without any workspace package's source tables, so a dev server's virtual module misses those namespaces until a transform reveals them. Negated patterns (`!packages/legacy`) are likewise not honored.
- evidence: read
- severity: low
- size: function
- cause: hand-rolled glob handles only `dir/*`
- confidence: sure

## A pnpm workspace root is never recognized, so the dev walk climbs past it into an enclosing checkout's node_modules
- where: packages/icons-plugin/src/tables.ts:118 (reachableTables)
- scenario: an app in a pnpm workspace (root has `pnpm-workspace.yaml`, no `workspaces` field) → `workspacePackageDirs` returns `undefined` at the root, so the loop keeps going up to `/`, reading every `node_modules` above it. That is the hazard the docstring says the stop exists to avoid (a worktree nested in a main checkout picks up the outer checkout's packages, whose tables can claim the same namespace under another owner, and `catalog.add` then fails the dev server's start).
- evidence: read
- severity: low
- size: function
- cause: workspace root detected only through package.json `workspaces`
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
