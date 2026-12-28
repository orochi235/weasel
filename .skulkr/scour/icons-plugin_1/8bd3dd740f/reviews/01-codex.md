## Production and dev can select different versions of the same glyph
- where: packages/icons-plugin/src/catalog.ts:145 (iconCatalog.settle)
- scenario: An app loads an installed icon package directly and through a dependency that has a nested copy. Both copies declare a table and define the same glyph with different artwork. Dev serves the nearest copy. The build ranks both declared tables equally and takes the later module path, so a nested copy under a dependency whose name sorts after the icon package wins in production.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/dev.ts, packages/icons-plugin/src/tables.ts
- size: design
- cause: declared table priority uses path sort order instead of package resolution distance
- confidence: sure

## Valid CommonJS can turn quoted examples into build-time icon refs
- where: packages/icons-plugin/src/collect.ts:62 (refsIn)
- scenario: An app imports a .cjs library that legally returns at top level and exports documentation text such as "Use /* @icon */ 'example:demo' here". The ES-module-only parse rejects the return and the fallback matches the text inside the string. The app build then fails if it has no example table, although the library names no icon at that location.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/parse.ts
- size: function
- cause: module-only parse forces a lexical fallback for valid scripts
- confidence: sure

## Watch builds miss a package's first generated source table
- where: packages/icons-plugin/src/catalog.ts:140 (iconCatalog.settle)
- scenario: An app imports a library barrel containing an annotated ref. The library declares `dist/icons.table.json`, its dist directory already exists, and no loaded module imports its icons.gen. The first watch build fails because no table exists yet. Generating the fallback under the library's src directory leaves the build failed because the plugin registered the manifest and dist path but nothing in src.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/tables.ts
- size: function
- cause: discovery registers existing source tables and omits potential fallback paths
- confidence: sure

## A Vite restart can retain glyphs the restart should drop
- where: packages/icons-plugin/src/dev.ts:99 (createDevTables.start)
- scenario: A programmatic Vite server gets a weaselIcons plugin through inline config. Delete a glyph from its source table and call server.restart(), which reuses the inline plugin object. Startup adds the new table to the old catalog, where the removed glyph stays in the old layer and remains in the served variant after restart.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/catalog.ts, packages/icons-plugin/src/index.ts
- size: function
- cause: catalog and dev discovery state outlive the server startup
- confidence: likely

## Tables installed under node_modules are given to a watcher that ignores them
- where: packages/icons-plugin/src/dev.ts:41 (followTables)
- scenario: An app serves icons from an ordinary installed dependency. Updating or regenerating that dependency's table under node_modules leaves the loaded variant stale with Vite's default watcher settings. Adding those paths explicitly to the same watcher leaves Vite's node_modules ignore rule in effect.
- evidence: read
- severity: medium
- size: design
- cause: explicit watches still inherit Vite's ignore rules
- confidence: likely

## An external relative import can be rewritten using the local build-time copy
- where: packages/icons-plugin/src/gens.ts:92 (genFiles)
- scenario: A Rollup resolver externalizes and redirects `./icons.gen.js` to a generated runtime module with namespace `deployed`. A local file with the original spelling uses namespace `local`. The plugin falls back to the local file after seeing the external resolution and emits `local:undo`, even though the import's actual icon function would give `deployed:undo`.
- evidence: read
- severity: medium
- size: line
- cause: external resolutions and unresolved specifiers share the disk fallback
- confidence: sure

## esbuild aliases and resolution options leave direct icon calls unrewritten
- where: packages/icons-plugin/src/gens.ts:89 (genFiles)
- scenario: An esbuild library uses the alias from the existing library build test to import `@ui/icons.gen`. esbuild resolves that import, but the plugin has no resolver on its transform context and skips the call. The library ships without the annotation, so the downstream trimmed app can omit the glyph. A relative extensionless import can also pick a different namespace when the build's resolveExtensions order differs from the disk fallback.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/index.ts, packages/icons-plugin/src/loaders.ts, packages/icons-plugin/src/tables.ts
- size: design
- cause: esbuild resolution is unavailable to the namespace lookup
- confidence: sure

## Generated JavaScript in virtual modules is skipped by both transforms
- where: packages/icons-plugin/src/index.ts:84 (compiledPlugin)
- scenario: A Vite plugin emits a virtual component module with a NUL-prefixed id and an annotated glyph ref in its JavaScript. The source and compiled passes both reject that id, even if a normal module in the same build supplies the icon table. The default variant omits the glyph.
- evidence: read
- severity: medium
- size: function
- cause: both transform filters reject all internal virtual ids
- confidence: sure

## esbuild code loaders on custom extensions bypass the icon transform
- where: packages/icons-plugin/src/index.ts:201 (weaselIcons)
- scenario: An esbuild library sets `loader: { '.component': 'tsx' }` and a .component module imports its generated icon and calls `icon('undo')`. The module is valid TSX for esbuild, but the plugin's extension filter excludes it before the loader lookup. The library ships a runtime call without an annotation for the downstream app.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/loaders.ts
- size: function
- cause: transform eligibility ignores the configured code loaders
- confidence: sure

## The esbuild loader lookup changes the case of configured extension keys
- where: packages/icons-plugin/src/loaders.ts:20 (buildLoaders)
- scenario: A library gives generated files such as `feature.RAW.ts` the loader `loader: { '.RAW.ts': 'text' }` so the application can import their contents verbatim. The plugin lowercases the extension, misses the configured loader, and hands the file to the TS loader. Raw content that is invalid TS then fails the build instead of being returned as text.
- evidence: read
- severity: low
- size: line
- cause: extension case normalization before configured loader lookup
- confidence: likely

## A nested declaration can supply the namespace of an exported icon
- where: packages/icons-plugin/src/namespace.ts:65 (calledNamespace)
- scenario: A documented standalone icons.gen module has a helper declared before its export, with `const icon = scopedIcon<never>('helper')` inside the helper and `export const icon = scopedIcon<never>('app')` at module level. The first same-named declarator wins despite being in an inner scope. Calls imported from the actual export are rewritten to the helper namespace.
- evidence: read
- severity: medium
- size: function
- cause: scope-insensitive search for the exported binding
- confidence: sure

## Namespace parsing retains every generated module ever read by the process
- where: packages/icons-plugin/src/namespace.ts:76 (namespaceIn)
- scenario: A long-lived process builds a succession of worktrees or projects with the plugin. Each absolute icons.gen path and its full source stay in the module-level map after builds close and worktrees disappear. Reusing the package across more builds grows retained memory without a bound.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/index.ts
- size: design
- cause: shared path cache has no eviction or lifecycle
- confidence: sure

## Re-annotating a JSX attribute can change its value when it contains a named entity
- where: packages/icons-plugin/src/annotate.ts:49 (annotateRefs)
- scenario: A JSX-preserving library chunk contains `<Badge label="ui:&copy;" />` and separately names a glyph whose literal ref is `'ui:&copy;'`. A JSX compiler such as Babel interprets the attribute as `ui:©`. The plugin sees the entity spelling as the string value and replaces the attribute with a JavaScript expression that evaluates to `ui:&copy;`, changing the runtime label.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/collect.ts, packages/icons-plugin/src/literal.ts
- size: function
- cause: JSX attribute reconstruction decodes only the five XML entity names
- confidence: sure

## A linked package's manifest can change without invalidating dev discovery
- where: packages/icons-plugin/src/dev.ts:123 (createDevTables.take)
- scenario: A Vite app imports a linked package outside its root. Its declared table file already exists, so the plugin registers a watch for that file. The package later changes weaselIcons.table to point at a different existing file. Its manifest was never added to the watcher, so seenPackages keeps the old decision and subsequent module transforms still omit the new table.
- evidence: read
- severity: medium
- size: line
- cause: package-change invalidation lacks a matching manifest subscription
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

<!-- done: 14 findings, files read: 10 -->
