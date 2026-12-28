## A discarded built table can still fail a source build
- where: packages/icons-plugin/src/catalog.ts:40 (tablesFrom)
- scenario: Build against a workspace package's source icons while that same package is regenerating its declared dist table. If dist/icons.table.json exists and is temporarily truncated, the build throws a JSON parse error even though the valid source table is the one that should supply the namespace.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/catalog.ts, packages/icons-plugin/src/tables.ts
- size: design
- cause: table parsing precedes stale-copy exclusion
- confidence: sure

## The namespace parse cache retains source from closed builds indefinitely
- where: packages/icons-plugin/src/namespace.ts:76 (namespaceIn)
- scenario: A long-running Node process builds successive projects or temporary checkouts, each with its own icons.gen.ts. Closing each build and deleting its checkout leaves the full generated source string and its path in the process-global map. New paths keep adding entries with no bound.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/namespace.ts, packages/icons-plugin/src/index.ts
- size: design
- cause: process-global cache without eviction
- confidence: sure

## An esbuild loader override with a capitalized extension is ignored
- where: packages/icons-plugin/src/loaders.ts:20 (buildLoaders)
- scenario: Configure `loader: { '.View.js': 'jsx' }` and bundle `Panel.View.js` containing JSX and an icon call. The plugin looks up `.view.js` and falls back to the JS loader. It misses the rewrite and, when another transform in the file produces output, can hand JSX back to esbuild under the JS loader.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/loaders.ts
- size: line
- cause: case folding before a case-sensitive override lookup
- confidence: sure

## A relative external icons.gen import is rewritten using a local file
- where: packages/icons-plugin/src/gens.ts:91 (genFiles)
- scenario: In a Rollup library build, externalize `./icons.gen.js` so that it is supplied by the host alongside the published bundle. A local file at that path returns `preview:ring`, and the host supplies one returning `host:ring`. The plugin discards the resolver's external flag, finds the local file through its disk fallback, and bakes in `preview:ring`.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/gens.ts
- size: line
- cause: external and unresolved results share the disk fallback
- confidence: sure

## A nested binding can supply the namespace for an unrelated export
- where: packages/icons-plugin/src/namespace.ts:65 (calledNamespace)
- scenario: An app's icons.gen.ts has a helper that creates its own `const icon = scopedIcon<'ring'>('preview')` before the top-level `export const icon = scopedIcon<'ring'>('app')`. The walk selects the helper's binding, so a consumer of the exported icon gets `preview:ring` instead of `app:ring`.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/namespace.ts
- size: function
- cause: exported binding selected by spelling across lexical scopes
- confidence: sure

## Compiled icon calls in JavaScript and TypeScript files miss the post-transform pass
- where: packages/icons-plugin/src/index.ts:84 (compiledPlugin)
- scenario: A Rollup transform listed after weaselIcons expands macros in a .tsx file, inserting a named icons.gen import and a literal icon call. The pre pass only sees the macro, and the post pass skips the file by extension. The resulting app calls icon at runtime, but its used variant omits the glyph.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/index.ts
- size: design
- cause: source and compiled passes are mutually exclusive by extension
- confidence: sure

## A dev watcher can introduce stale glyphs from the built copy of a source table
- where: packages/icons-plugin/src/dev.ts:91 (createDevTables)
- scenario: Start Vite with a linked workspace package served from source. Its source table has already deleted a glyph, and the stale dist table containing that glyph was skipped at startup. Rebuilding dist from an older checkout or copying its table back emits a change or add event. The watcher inserts the built layer, making the deleted glyph appear for the first time in the running server.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/dev.ts, packages/icons-plugin/src/catalog.ts
- size: function
- cause: watcher bypasses the same-package source-table exclusion
- confidence: sure

## Re-annotation can change the value of a preserved JSX attribute
- where: packages/icons-plugin/src/annotate.ts:49 (annotateRefs)
- scenario: A library preserving JSX uses a literal icon ref `'pkg:&eacute;'` and also emits `<Label text="pkg:&eacute;" />`. The JSX attribute normally decodes to `pkg:é` when the downstream compiler reads it. The annotation pass treats the entity spelling as the recorded ref and changes the attribute to a JS expression that now passes the literal text `pkg:&eacute;`.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/collect.ts, packages/icons-plugin/src/literal.ts
- size: function
- cause: JSX text decoding recognizes only XML named entities
- confidence: likely

## Esbuild resolution order can differ from the file used to qualify a call
- where: packages/icons-plugin/src/gens.ts:92 (genFiles)
- scenario: In an esbuild library with `resolveExtensions: ['.js', '.ts']`, import `./icons.gen` from a directory containing current icons.gen.ts and an older icons.gen.js with a different namespace. Esbuild resolves to the JS module, while the disk fallback in genFile picks the TS module and emits its namespace in the rewritten literal.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/index.ts, packages/icons-plugin/src/gens.ts, packages/icons-plugin/src/tables.ts
- size: design
- cause: disk fallback uses hard-coded extension precedence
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

<!-- done: 9 findings, files read: 10 -->
