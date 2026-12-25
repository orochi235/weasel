## A dev server never finds the icon table of a transitive dependency that is not hoisted (every pnpm install)
- where: packages/icons-plugin/src/tables.ts:204 (reachableTables)
- scenario: a pnpm app depends on `@weasel-js/labkit` alone, whose glyphs come from its own dependencies (`@weasel-js/ui`, `editing`, `kernel3d`). pnpm links only labkit into the app's `node_modules`; the rest sit in `node_modules/.pnpm/<labkit>/node_modules/`, and the walk skips names starting with `.` and never looks beside a linked package's real path. npm's nested `node_modules/a/node_modules/b` is missed the same way. Vite pre-bundles labkit with those packages inside, so no transform names their files either. `virtual:weasel-icons` in dev lacks their namespaces and their icons draw nothing, `virtual:weasel-icons/<namespace>` fails to load, and the production build of the same app is right because it sees each module. Should: follow a table-bearing or any reached package's own dependencies from its real path.
- evidence: read
- severity: high
- fix: packages/icons-plugin/src/tables.ts, packages/icons-plugin/src/tables.test.ts
- size: function
- cause: only top-level node_modules entries are scanned, not their dependencies
- confidence: sure

## An import of any file whose name merely ends in `icons.gen` is rewritten with the neighbouring table's namespace
- where: packages/icons-plugin/src/gens.ts:10 (ICONS_GEN)
- scenario: `src/` holds the generated `icons.gen.ts` and `icons.table.json` (namespace `core`) and an unrelated `menu-icons.gen.ts` exporting its own `icon(name)` with no `scopedIcon` call. `import { icon } from './menu-icons.gen'; icon('x')` matches the unanchored pattern, `namespaceIn` finds no call and falls back to the table beside the file, and the call is replaced by `'core:x'`: the module's own function never runs. The scan in `tables.ts` (`GEN`) and `dev.ts` (`GEN_FILE`) both anchor the name to `icons.gen.*`, so the two answers to "is this an icons.gen module" differ. Should: require the basename to be `icons.gen`.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/gens.ts, packages/icons-plugin/src/rewrite.test.ts
- size: line
- cause: regex not anchored at a path separator
- confidence: sure

## A namespace import, default import, re-export, dynamic import or require of an unresolved icons.gen is dropped with no warning
- where: packages/icons-plugin/src/rewrite.ts:54 (rewriteIconCalls)
- scenario: under esbuild a bare specifier is never followed, so `import * as g from '@pkg/icons.gen'; g.icon('x')` or `export { icon } from '@pkg/icons.gen'` has no namespace. `if (namespace && use.unfollowed)` and the `!namespace` branch, which looks only for a named `icon` specifier, both stay silent, though the calls go unrewritten and their glyphs miss a trimmed build. The same file with `import { icon } from '@pkg/icons.gen'` warns, and with the specifier resolved each of these forms warns too. Should: warn for every form that takes `icon`, resolved or not.
- evidence: read
- severity: low
- size: function
- cause: warning for unfollowed forms gated on a known namespace
- confidence: sure

## `import gen = require('./icons.gen')` is not seen as a load of icons.gen, so its icons are lost silently
- where: packages/icons-plugin/src/gens.ts:46 (genUses)
- scenario: a TypeScript module writes `import gen = require('./icons.gen'); gen.icon('undo');`. That parses to a `TSImportEqualsDeclaration` holding a `TSExternalModuleReference`, neither an `ImportDeclaration` nor a `CallExpression` of `require`, so `genUses` returns nothing: no warning, the call is not rewritten, and the table beside that icons.gen is not taken in through this module. `const gen = require('./icons.gen')` does warn. Should: record it as a `require` use (a type-only one aside).
- evidence: read
- severity: low
- size: function
- cause: import-equals form missing from the list of loading forms
- confidence: likely

## In dev, a namespace conflict met in a transform is reported once, then the package's tables stay missing in silence
- where: packages/icons-plugin/src/dev.ts:115 (createDevTables take)
- scenario: a dev transform reveals a package outside the startup scan whose declared table claims a namespace another owner holds (or a custom variant's name). `seenPackages` gets the package before `catalog.add` runs; `add` throws, and the `tables.map` stops there, so later tables in the same batch are not taken in either. The next transform of any module in that package finds it in `seenPackages`, reads nothing, and succeeds: after a reload the error is gone and the glyphs are missing. An unreadable table does undo the mark (`unread`); a refused one does not. Should: forget the package when `add` throws, so the error repeats until fixed.
- evidence: read
- severity: low
- size: function
- cause: package marked seen before its tables are accepted
- confidence: sure

## In dev, an unbuilt package's source tables met by a transform are neither watched nor ranked ahead of its built table
- where: packages/icons-plugin/src/dev.ts:119 (createDevTables take)
- scenario: a transform reveals a package the startup scan did not reach (an alias to a directory outside the workspace) that declares `./dist/icons.table.json`, not built yet, and whose modules seen so far import no `icons.gen`. `declaredTables` answers with its source tables, but `met` holds only the `built` path: `built` is ranked first and the source tables, ranked later by `rankOf(t.file)`, come after it. Once the package builds, its built table overrides the source glyphs, the reverse of the order `start` gives the same package (`own`/`files` before `built`) and of the 2026-12-24 ruling that a built table gives way to the package's source table. The source files are also never passed to `follow`, so regenerating one outside the vite root changes nothing until a restart. Should: put `declaredTables(d).files` in `met` ahead of `built`.
- evidence: read
- severity: low
- size: line
- cause: `met` omits the source fallback files
- confidence: sure

## A `pnpm-workspace.yaml` flow list that spans lines, or holds a brace glob, loses its packages
- where: packages/icons-plugin/src/tables.ts:145 (pnpmWorkspacePatterns)
- scenario: `packages: [\n  'packages/*',\n  'apps/*'\n]` is valid YAML that pnpm reads, but the flow pattern needs `[` and `]` on one line and the item lines start with no `-`, so the result is `[]`. An empty list still counts as a workspace root, so the walk stops there having taken no workspace package, and dev serves none of their source tables. On one line, `packages: ['packages/{a,b}']` is split at the comma inside the quotes into `'packages/{a` and `b}'`, which match nothing. Should: read the sequence across lines and split only outside quotes.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/tables.ts, packages/icons-plugin/src/tables.test.ts
- size: function
- cause: line-based parse of a flow sequence, split on every comma
- confidence: sure

## A TypeScript alias to a namespace member named `icon` is warned of as a use of the imported `icon`
- where: packages/icons-plugin/src/scope.ts:229 (unshadowedUses visit)
- scenario: `import { icon } from './icons.gen'; import Glyph = Shapes.icon; icon('x');`. The walk visits both sides of the `TSQualifiedName`, and its `right` is a plain `Identifier` named `icon`, so `onOther` runs and the build warns "icon … is used other than as a direct call in 1 place(s)" about a member of another object. `MemberExpression` skips its `property` for this reason; `TSQualifiedName` has no such case. Should: visit only `left`.
- evidence: read
- severity: low
- size: line
- cause: TSQualifiedName's right side treated as a reference
- confidence: likely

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
