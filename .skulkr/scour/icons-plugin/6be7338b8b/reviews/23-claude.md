# icons-plugin review

## A dev server never finds the icon tables of transitive dependencies that are not hoisted, as in every pnpm install
- where: packages/icons-plugin/src/tables.ts:208 (reachableTables)
- scenario: an app installed with pnpm depends on one weasel package that itself depends on `@weasel-js/ui` (or any package declaring `weaselIcons`), and does not list ui itself. ui then sits only in `node_modules/.pnpm/…/node_modules/@weasel-js/ui`. The scan reads the direct entries of each `node_modules`, skips every name starting with `.`, and never follows a found package's own dependencies. The function's own comment says vite pre-bundles dependencies past the plugin, so no transform reveals the table later. In dev `virtual:weasel-icons` therefore lacks the `ui` namespace and those icons are missing, while a production build of the same app has them. The same happens under npm for a package nested in another's `node_modules`. The scan should resolve each found package's dependencies.
- evidence: read
- severity: high
- size: function
- cause: only top-level node_modules entries are scanned, not the dependency graph
- confidence: sure

## A dev server refuses to start over a namespace conflict with a table the app never uses
- where: packages/icons-plugin/src/dev.ts:103 (createDevTables.start)
- scenario: a workspace has `apps/a` and `apps/b`, each with its own `icons.gen.ts` and table of namespace `app`, owned by `@x/a` and `@x/b`. `reachableTables` reads the source tables of every workspace package, sibling apps included, and `start` passes each to `catalog.add(ctx, t)`, which fails with "claimed by both". Neither app's dev server can start, though each builds, since a build takes only the tables of packages in its module graph. A custom variant that has the name of an unrelated sibling's namespace fails the same way. A table no module of the app uses should not stop the server; `watch` already says tables of namespaces the app never uses "stay out".
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/dev.ts, packages/icons-plugin/src/catalog.ts, packages/icons-plugin/src/tables.ts
- size: function
- cause: ownership conflicts are enforced on every reachable table, not on the used ones
- confidence: sure

## A second copy's declared table is dropped whole when its namespace is already held, so glyphs only it has go missing
- where: packages/icons-plugin/src/catalog.ts:37 (tablesFrom)
- scenario: two copies of one package are in play, and the farther one has a glyph the nearer lacks. In dev, `take` passes `catalog.holds`, so when a module of the second copy is first transformed its declared table is discarded for sharing a namespace and owner, and its glyph is absent; a build of two installed copies merges both tables and has it. In a build where one copy is source (its `icons.gen` is imported) and the other installed, the installed table is discarded too, and a ref only it holds fails the build with "is not in …'s table". Layers already have ranks, and `reread` merges the same declared file glyph by glyph when it is built after the transform, so the result also depends on whether the table was built before or after. The declared table should go in as a lower-ranked layer.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/catalog.ts, packages/icons-plugin/src/dev.ts
- size: function
- cause: shadowing by namespace and owner instead of merging by rank
- confidence: sure

## Under rolldown a module is read by its extension, ignoring the module type the build gives it
- where: packages/icons-plugin/src/index.ts:114 (transform)
- scenario: only esbuild gets a `lang` from the build's loaders. Under rolldown with `moduleTypes: { '.js': 'ts' }`, a `.js` module holding TypeScript is parsed as js, then jsx, fails, and its `icon()` calls are left unrewritten with a warning, though the bundler compiles it. With `moduleTypes: { '.txt': 'text' }`, the compiled-module pass scans the raw text as JavaScript: text quoting `/* @icon */ 'x:y'` falls back to the regex scan and records a ref, which fails an app build when no table holds it. The esbuild path handles both cases. rolldown gives the module type in the transform hook's third argument.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/index.ts, packages/icons-plugin/src/loaders.ts
- size: function
- cause: the build's module type is consulted for esbuild only
- confidence: likely

## A rollup build given another build's `cache` ships without the glyphs its cached modules name
- where: packages/icons-plugin/src/index.ts:135 (transform)
- scenario: `rollup({ cache: previousBundle.cache, plugins: [weaselIcons.rollup({ mode: 'app' })] })` with a new plugin instance. rollup skips the transform hooks of each module whose source is unchanged, so `catalog.record` never runs for them. `settle` then sees no uses, and `virtual:weasel-icons` leaves out their glyphs with no error, since the refs were never recorded to be checked. The plugin has no `shouldTransformCachedModule` hook and stores nothing in module `meta`.
- evidence: read
- severity: low
- size: function
- cause: per-module uses live only in the plugin instance, and transform is assumed to run
- confidence: likely

## A pnpm `packages` flow sequence over several lines, or one holding a brace glob, is misread
- where: packages/icons-plugin/src/tables.ts:144 (pnpmWorkspacePatterns)
- scenario: `packages: [` with its items on the following lines matches neither the one-line flow regex nor the block branch, so the result is `[]`. That still counts as a workspace root, so the upward walk stops there with no workspace packages, and the dev server misses the source tables of any not linked in a `node_modules` it scans. On one line, `packages: ["packages/{a,b}"]` is split at the comma inside the quotes into `"packages/{a` and `b}"`, which match nothing. Both are valid YAML that pnpm reads.
- evidence: read
- severity: low
- size: function
- cause: line-based YAML parsing with a naive comma split
- confidence: sure

## `import gen = require('./icons.gen')` is not reported as unfollowed
- where: packages/icons-plugin/src/gens.ts:39 (genUses)
- scenario: a `.cts` or `.ts` module has `import gen = require('./icons.gen'); gen.icon('close')`. The node is a `TSImportEqualsDeclaration` holding a `TSExternalModuleReference`, not a call to `require`, so `genUses` finds no use. The call is not rewritten and nothing warns, so the glyph is missing from a trimmed build. `const gen = require('./icons.gen')` and `import * as gen` both warn.
- evidence: read
- severity: low
- size: line
- cause: unhandled import form
- confidence: sure

## A source table read for a package first met while serving is not watched
- where: packages/icons-plugin/src/dev.ts:115 (createDevTables.take)
- scenario: a transform reveals a package outside the startup scan and outside vite's root whose manifest has `weaselIcons` with no `table`, or whose built table is missing while `dist` exists. `tablesFrom` reads that package's source tables, but `met`, the list given to `follow`, holds only the tables beside imported gens and the `built` path. The source table is served but never added to the watcher, so regenerating it does nothing until a restart, where the same table found by the startup scan is followed.
- evidence: read
- severity: low
- size: line
- cause: `declaredTables(d).files` left out of the followed list
- confidence: likely

## `variants` is accepted and silently ignored in library mode
- where: packages/icons-plugin/src/index.ts:19 (WeaselIconsOptions)
- scenario: `weaselIcons.vite({ mode: 'library', variants: { picker: { tags: ['tool'] } } })` typechecks. `resolveId` resolves virtual modules only in app mode, so the variants do nothing, with no message. The options should be a union in which only `mode: 'app'` has `variants`.
- evidence: read
- severity: low
- size: design
- cause: one options type for two modes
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

<!-- done: 9 findings, files read: 18 -->
