# icons-plugin: findings

## A dev server misses the tables of transitive dependencies that are not hoisted, so every pnpm app lacks their glyphs
- where: packages/icons-plugin/src/tables.ts:193 (reachableTables)
- scenario: an app installed with pnpm lists `@weasel-js/labkit` (or `path-tools`) but not `@weasel-js/ui` / `@weasel-js/editing`, which it depends on. pnpm puts only the direct dependency in `node_modules`; the others lie in `node_modules/.pnpm/…/node_modules/`, and the scan reads only the immediate entries of `node_modules` and skips every name starting with `.`. vite pre-bundles the dependency, so no transform reveals them either. `virtual:weasel-icons` in dev holds no `ui` or `editing` table and those icons draw nothing, while the production build has them. The same happens with npm for a dependency nested under `node_modules/a/node_modules/b`, or for the own dependencies of a package linked from outside the workspace. The scan should follow each package's dependencies from its real path (or read the nested/`.pnpm` directories).
- evidence: read
- severity: high
- fix: packages/icons-plugin/src/tables.ts
- size: function
- cause: scan reads only top-level node_modules entries, never a package's own dependencies
- confidence: sure

## A watch build never reruns when the table beside an `icons.gen` module is written for the first time
- where: packages/icons-plugin/src/catalog.ts:121 (settle)
- scenario: under `rollup --watch` (chokidar without fsevents, as on Linux), an app imports `./icons.gen` whose `icons.table.json` is not generated yet. The build fails with "no package in this build provides the icon namespace". The generator then writes the table, and nothing reruns. `settle` calls `watch(tableFileBeside(g))` with no package, so index.ts's callback skips `outputs.dirFor`, and only the missing path itself is watched, which the watcher passes over (outputs.ts and watch.build.test.ts both say so). A missing table a package declares gets its nearest directory watched, and the dev server does that for both kinds.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/catalog.ts, packages/icons-plugin/src/index.ts
- size: line
- cause: missing-file directory watch applied to declared tables only
- confidence: likely

## `import gen = require('./icons.gen')` is neither followed nor warned about
- where: packages/icons-plugin/src/gens.ts:39 (genUses)
- scenario: a TypeScript module built with esbuild in library mode writes `import gen = require('./icons.gen'); export const a = gen.icon('undo');`. The parser gives a `TSImportEqualsDeclaration` holding a `TSExternalModuleReference`, not a `require` call, and `genUses` looks only at import/export declarations, `ImportExpression` and `require(…)` calls. The result has no uses: the call stays unrewritten and unannotated, the glyph is missing from a trimmed app, and the build says nothing. `const gen = require('./icons.gen')` in the same module does warn.
- evidence: read
- severity: low
- size: line
- cause: import-equals form missing from the list of ways to load a module
- confidence: likely

## An unresolved `icons.gen` import warns only when `icon` is imported by name
- where: packages/icons-plugin/src/rewrite.ts:53 (rewriteIconCalls)
- scenario: a namespace cannot be read for the specifier (a bare alias under esbuild, or a gen module with no readable `scopedIcon` call and no table). `import { icon } from '@app/icons.gen'` warns that its calls are not rewritten. `import * as g from '@app/icons.gen'; g.icon('x')`, `export { icon } from '@app/icons.gen'`, `import()`, `require` and a default import are silent, because each `unfollowed` warning is gated on `namespace` being known. Those same forms warn when the namespace is known, though the glyph is missed in both cases.
- evidence: read
- severity: low
- size: function
- cause: unfollowed-form warnings gated on a namespace they do not need
- confidence: sure

## `scopedIcon` imported under another name is not recognized
- where: packages/icons-plugin/src/namespace.ts:18 (scopedCall)
- scenario: an app's `icons.gen.ts` holds `import { scopedIcon as scope } from '@weasel-js/icons'; export const icon = scope<never>('my-app');` with no table beside it, as the README describes for app code. `scopedCall` matches the callee's spelling against `/^scopedIcon[\w$]*$/`, so no namespace is found. Every `icon('ui:close')` in the app stays a call and its glyph is left out of the build, with only a warning that the specifier "names no icons.gen module this build can read a namespace from". An aliased `createRequire` is followed through its import (scope.ts `loaderIn`), and this should be too.
- evidence: read
- severity: low
- size: function
- cause: callee matched by spelling, not through its import
- confidence: sure

## In dev, the source tables of an unbuilt package found by a transform are taken in but not watched
- where: packages/icons-plugin/src/dev.ts:115 (createDevTables.take)
- scenario: the app aliases a package outside its root and workspace, whose declared `weaselIcons.table` is not built. A transform of one of its modules reads all its source tables through `declaredTables(...).files`, but `met`, the list given to `follow`, holds only the tables beside imported gens and the `built` path. For a source table whose `icons.gen` the app has not itself transformed (a second namespace in the package, say), a regenerated `icons.table.json` raises no watcher event, so its new glyphs stay missing until a restart. `settle` watches both `built` and `files` in a build.
- evidence: read
- severity: low
- size: line
- cause: `files` omitted from the followed set
- confidence: likely

## A multi-line flow list in `pnpm-workspace.yaml` is read as no packages
- where: packages/icons-plugin/src/tables.ts:144 (pnpmWorkspacePatterns)
- scenario: `packages: [` on one line, then `'packages/*',` and `]` on the following lines, is valid YAML that pnpm accepts. The flow pattern needs both brackets on one line and the continuation lines do not start with `-`, so the function returns `[]`. The directory still counts as a workspace root, so the walk stops there with no workspace package's source tables, and a dev server lacks the glyphs of any workspace package not linked into a `node_modules` it scans. A brace glob in a one-line list, `['{apps,libs}/*']`, is also split at its comma into two broken patterns.
- evidence: read
- severity: low
- size: function
- cause: line-by-line YAML reading that splits on every comma
- confidence: sure

## `variants` is accepted and silently ignored in library mode
- where: packages/icons-plugin/src/index.ts:19 (WeaselIconsOptions)
- scenario: `weaselIcons.vite({ mode: 'library', variants: { round: { tags: ['round'] } } })` type-checks and builds, but library mode never resolves or emits a virtual module, so the option does nothing. The options should be two variants on `mode`, with `variants` only on `app`.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/index.ts
- size: design
- cause: one options type for two modes, with a field one of them ignores
- confidence: sure

## Files read

- packages/icons-plugin/src/annotate.ts
- packages/icons-plugin/src/bundlers.ts
- packages/icons-plugin/src/catalog.ts
- packages/icons-plugin/src/collect.ts
- packages/icons-plugin/src/dev.ts
- packages/icons-plugin/src/gens.ts
- packages/icons-plugin/src/index.ts
- packages/icons-plugin/src/literal.ts
- packages/icons-plugin/src/loaders.ts
- packages/icons-plugin/src/namespace.ts
- packages/icons-plugin/src/outputs.ts
- packages/icons-plugin/src/parse.ts
- packages/icons-plugin/src/pbt.fixture.ts
- packages/icons-plugin/src/rewrite.ts
- packages/icons-plugin/src/scope.ts
- packages/icons-plugin/src/tables.ts
- packages/icons-plugin/src/virtual.ts
- packages/icons-plugin/src/walk.ts

<!-- done: 8 findings, files read: 18 -->
