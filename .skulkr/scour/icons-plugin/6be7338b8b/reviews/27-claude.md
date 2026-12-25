## The compiled-module pass has no ordering under plain rollup and rolldown, so an SFC plugin listed after the icon plugin is never read
- where: packages/icons-plugin/src/index.ts:63 (compiledPlugin)
- scenario: `rollup({ plugins: [weaselIcons.rollup({ mode: 'app' }), vue()] })` (or `.rolldown`). `compiledPlugin` relies on `enforce: 'post'`, which only vite reads: unplugin's `toRollupPlugin` never turns it into a hook order, and rollup runs transforms in list order. The pass sees the raw `.vue`/`.svelte` text, fails to parse it ("icon() calls left unrewritten, the module did not parse"), and never sees the JS compiled afterwards. Its `icon('x')` calls stay calls and their glyphs are missing from the trimmed build. It should run after the plugins that compile, as its comment and the reference ("runs after other plugins on modules they compile to JS") say. `renderChunk` in the same file is given `{ order: 'post' }` for just this reason; the transform is not.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/index.ts
- size: function
- cause: vite-only `enforce` used where rollup needs a hook `order: 'post'`
- confidence: sure

## A dev server refuses to start over a namespace clash between workspace packages the app never uses, though the build passes
- where: packages/icons-plugin/src/dev.ts:100 (createDevTables start)
- scenario: a workspace holds `apps/a` and `apps/b`, each with its own `icons.gen.ts` and table under namespace `app`, with owners `a` and `b`. `vite build` in `apps/a` reads only the packages of modules in its graph and succeeds. `vite serve` in `apps/a` takes the source tables of every workspace package through `reachableTables`, and `catalog.add` calls `fail` on "the icon namespace "app" is claimed by both a and b" inside `configResolved`, so the server never starts. The same happens when a custom variant has the name of an unrelated workspace package's or installed package's namespace. A clash among tables that are merely in reach should not be fatal; `watch` already keeps out tables of namespaces the app never uses.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/dev.ts, packages/icons-plugin/src/catalog.ts
- size: function
- cause: speculatively reachable tables held to the rule for tables in the build
- confidence: sure

## The dev server never finds tables of transitive dependencies that are not hoisted
- where: packages/icons-plugin/src/tables.ts:193 (reachableTables)
- scenario: under pnpm's default layout an app depends on package A, which depends on icon-bearing package B. B is linked only under `node_modules/.pnpm/…/node_modules`, not in the app's own `node_modules`. The scan lists the direct entries of each `node_modules` at or above the root, skips names starting with `.`, and never follows a found package's own dependencies. Vite pre-bundles A and B without running the plugin, so no transform reveals B's table either. `virtual:weasel-icons` lacks B's namespace in dev and its icons do not resolve, while `vite build` transforms B's modules and ships them. An npm install that nests a second version of B under `node_modules/A/node_modules` loses that copy's glyphs the same way.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/tables.ts
- size: function
- cause: scan covers top-level node_modules entries only, not dependencies of the packages found
- confidence: likely

## In dev, a second copy of a package's declared table is dropped whole, where a build merges it
- where: packages/icons-plugin/src/dev.ts:118 (createDevTables take)
- scenario: two versions of a package are installed, the newer nested one adding glyph `lib:new`, and the nested one is served through transforms (`optimizeDeps.exclude`, or inlined under vitest). Its transform calls `tablesFrom(gens, fresh, catalog.holds, …)`, and `holds` is true for any table of the same namespace and owner, so the nested table is discarded and `lib:new` is missing from every variant. `settle` passes no `held`, so the build merges both and resolves it. Dev also disagrees with itself: the file was ranked by `met.forEach(rankOf)`, so merely rewriting it makes `reread` add it as a layer and the glyph appears. Since the catalog now ranks layers by file, `take` should add the table at its rank.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/dev.ts, packages/icons-plugin/src/catalog.ts
- size: function
- cause: namespace-and-owner `held` filter left over from before tables were layered by file and rank
- confidence: sure

## `import gen = require('./icons.gen')` is neither followed nor warned about
- where: packages/icons-plugin/src/gens.ts:39 (genUses)
- scenario: a TypeScript module written `import gen = require('./icons.gen'); gen.icon('undo')`, which esbuild compiles in library mode. `genUses` handles ES imports, re-exports, `import()`, and `require(…)` calls, but the parser gives this form as a `TSImportEqualsDeclaration` holding a `TSExternalModuleReference`, not a `CallExpression`. No use is recorded, so the call stays unrewritten with no warning, and an app build trims the glyph. Every other unfollowed form, plain `require` included, warns.
- evidence: read
- severity: low
- size: line
- cause: import-equals form missing from the list of ways to load a module
- confidence: sure

## A pnpm `packages:` flow sequence over several lines, or holding a brace glob, is misread
- where: packages/icons-plugin/src/tables.ts:135 (pnpmWorkspacePatterns)
- scenario: `packages: [` with its items on the following lines, as a formatter writes a long list, matches neither the one-line flow pattern nor the `-` item pattern, so the patterns come back empty. `reachableTables` then takes the directory for a workspace root with no packages, and the dev server serves none of the workspace's source tables. On one line, `packages: ['packages/{a,b}']` is split at the comma inside the braces into `'packages/{a` and `b}'`, and neither matches anything. Both are valid YAML that pnpm accepts.
- evidence: read
- severity: low
- size: function
- cause: line-by-line regex reading of YAML, splitting on every comma
- confidence: sure

## One unreadable directory under the app root stops the dev server from starting
- where: packages/icons-plugin/src/tables.ts:101 (sourceTableFilesUnder)
- scenario: the app root holds a directory the user cannot list, such as a container's database volume (`./data`, mode 0700, another owner), or one removed while the scan runs. `readdirSync` throws EACCES or ENOENT out of `reachableTables` and `configResolved`, and `vite serve` fails, though nothing there concerns icons. Tables and manifests that will not read are passed to `unreadable` and skipped with a warning; the directory walk has no such path.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/tables.ts
- size: function
- cause: directory listing not covered by the `Unreadable` handling
- confidence: sure

## `variants` is accepted in library mode and silently ignored
- where: packages/icons-plugin/src/index.ts:19 (WeaselIconsOptions)
- scenario: `weaselIcons.vite({ mode: 'library', variants: { small: { tags: ['s'] } } })` typechecks, but library mode emits no virtual module, so the option does nothing and an import of `virtual:weasel-icons/small` is left unresolved. The options should be a union in which only `mode: 'app'` takes `variants`.
- evidence: read
- severity: low
- size: design
- cause: one options interface for two modes, with a field only one reads
- confidence: sure

## Files read

packages/icons-plugin/src/annotate.ts
packages/icons-plugin/src/bundlers.ts
packages/icons-plugin/src/catalog.ts
packages/icons-plugin/src/collect.ts
packages/icons-plugin/src/dev.ts
packages/icons-plugin/src/gens.ts
packages/icons-plugin/src/index.ts
packages/icons-plugin/src/literal.ts
packages/icons-plugin/src/loaders.ts
packages/icons-plugin/src/namespace.ts
packages/icons-plugin/src/outputs.ts
packages/icons-plugin/src/parse.ts
packages/icons-plugin/src/pbt.fixture.ts
packages/icons-plugin/src/rewrite.ts
packages/icons-plugin/src/scope.ts
packages/icons-plugin/src/tables.ts
packages/icons-plugin/src/virtual.ts
packages/icons-plugin/src/walk.ts

<!-- done: 8 findings, files read: 18 -->
