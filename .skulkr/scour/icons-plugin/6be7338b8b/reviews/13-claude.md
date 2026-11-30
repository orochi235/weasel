## A name holding more than one colon fails the build blaming a namespace that is really the whole ref
- where: packages/icons-plugin/src/catalog.ts:83 (iconCatalog.settle)
- scenario: `icon('a:b:c')` (or `icon(':x')`) passes rewrite's NAME check, `qualify` leaves it as is since it holds a colon, and the ref `a:b:c` is recorded. `splitIconRef` rejects it, so settle fails with `no package in this build provides the icon namespace "a:b:c"`. That reads as a missing package. It should say the ref is malformed. Failing the build is right; the message points the user at the wrong cause.
- evidence: read (rewrite.ts NAME, names.ts qualify/splitIconRef, catalog.ts settle)
- severity: low
- fix: packages/icons-plugin/src/catalog.ts
- size: line
- cause: `!parts` and `!table` share one message
- confidence: sure

## workspacePackageDirs reads only `dir/*` patterns, so `**`, nested globs and negations are taken literally
- where: packages/icons-plugin/src/tables.ts:98 (workspacePackageDirs)
- scenario: with a root `workspaces: ["packages/**"]` or `["apps/*/*"]`, the pattern is joined as a literal path, fails the package.json filter and yields no packages. dev's `reachableTables` then preloads none of those packages' source tables, so a `virtual:weasel-icons` loaded before their modules transform is missing their glyphs until a transform adds them and forces a full reload. A negation such as `"!packages/legacy"` is dropped too, while `packages/*` still includes the package it excludes, so its tables are preloaded and can collide on a namespace.
- evidence: read
- severity: low
- size: function
- cause: hand-rolled glob subset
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
