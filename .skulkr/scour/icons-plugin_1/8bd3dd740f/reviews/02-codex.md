## JSX named entities can hide a ref from library reannotation
- where: packages/icons-plugin/src/literal.ts:25 (jsxText)
- scenario: A library chunk that preserves JSX contains `<Icon name="lib:caf&eacute;" />` for the recorded ref `lib:café`. A JSX compiler such as Babel decodes that attribute to the recorded ref. Both reannotation and the stripped-annotation check leave it alone, so the consuming app can omit the café glyph.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/collect.ts, packages/icons-plugin/src/annotate.ts
- size: function
- cause: JSX entity decoding limited to five XML names
- confidence: likely

## A stale built table can fail an app build before being discarded
- where: packages/icons-plugin/src/catalog.ts:40 (tablesFrom)
- scenario: An app consumes a workspace package's source and its valid source table, while a concurrent package build is rewriting the same package's declared dist table. If the dist file exists and contains partial JSON when read, the app build throws during JSON parsing. Its source table should supply the package's namespace without depending on the stale copy.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/tables.ts
- size: design
- cause: stale table exclusion happens after a fatal read
- confidence: sure

## esbuild can rewrite a relative icon import using a different file than esbuild resolves
- where: packages/icons-plugin/src/gens.ts:92 (genFiles)
- scenario: A library keeps both `icons.gen.ts` and `icons.gen.js` with distinct namespaces and configures esbuild's `resolveExtensions` with `.js` before `.ts`. For a relative extensionless import, the plugin's disk fallback takes the TS file using its fixed order and emits its namespace, while esbuild resolves the JS file. The rewritten literal has the wrong namespace.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/index.ts, packages/icons-plugin/src/tables.ts
- size: design
- cause: disk fallback ignores esbuild resolution
- confidence: sure

## An explicitly external icons.gen import can still be rewritten from disk
- where: packages/icons-plugin/src/gens.ts:91 (genFiles)
- scenario: A Rollup library externalizes its relative `./icons.gen.js` import so the deployed consumer can supply that module. The build directory also has an `icons.gen.js` used for local development. When the resolver reports the import as external, the plugin falls back to that local file and replaces the call with its namespace. The deployed module's `icon` function no longer decides the result.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/gens.ts
- size: line
- cause: external and unresolved resolutions share a fallback
- confidence: sure

## Reusing a Rollup cache across alias changes preserves the old namespace
- where: packages/icons-plugin/src/index.ts:188 (cachedHook)
- scenario: Build a module importing `@app/icons.gen` with the alias pointing to package A. Pass the resulting Rollup cache to a new build with the alias pointing to package B and leave both packages on disk. The cache hook checks only whether A still reports its original namespace, so it accepts the literal rewritten for A and records the old table, even though the new alias is meant to select B.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/gens.ts
- size: design
- cause: cached use stores the resolved file but omits the original specifier and its current resolution
- confidence: sure

## An esbuild loader configured for a mixed-case suffix is ignored
- where: packages/icons-plugin/src/loaders.ts:20 (buildLoaders)
- scenario: Configure `loader: { '.TXT.js': 'text' }` and import `./notice.TXT.js` containing plain prose. The filename still passes the source filter because it ends in `.js`. The plugin lowercases the longer suffix before looking it up, misses the configured text loader, and can hand the prose to esbuild using the JS loader.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/loaders.ts
- size: line
- cause: suffix lowercased before exact option lookup
- confidence: likely

## An earlier assignment to an unrelated object's icon property can supply the exported icon's namespace
- where: packages/icons-plugin/src/namespace.ts:68 (calledNamespace)
- scenario: A project's `icons.gen.ts` sets `preview.icon = scopedIcon<'star'>('preview')` before `export const icon = scopedIcon<'star'>('app')`. Importers call the exported function, whose result is `app:star`. The first assignment sets `bound` and the exported declaration cannot replace it, so the plugin rewrites those calls as `preview:star`.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/namespace.ts
- size: function
- cause: property name alone is taken as evidence of an export
- confidence: sure

## Namespace parsing retains deleted projects' generated source for the lifetime of the process
- where: packages/icons-plugin/src/namespace.ts:76 (namespaceIn)
- scenario: A process runs builds for a succession of checkouts at distinct paths and disposes each build and checkout. Reading an `icons.gen.ts` adds its full source to the process-wide map. Disposing builds and removing generated modules never evicts their entries, so retained source grows with the number of checkouts.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/index.ts
- size: design
- cause: unbounded module-level cache keyed by absolute file path
- confidence: sure

## Dev can serve glyphs from a stale built table depending on which module transforms first
- where: packages/icons-plugin/src/dev.ts:129 (createDevTables.take)
- scenario: A linked package discovered after server startup has a source table and a built table with an extra glyph that the source removed. If the first transformed module imports its `icons.gen`, the stale built table is excluded. If a sibling module with no such import transforms first, it admits the built table. When the importer transforms later, it adds the source layer without excluding the already-held built layer, and the removed glyph stays visible. The same source and built inputs give different variants based on transform order.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/catalog.ts
- size: design
- cause: stale-copy filtering applies only to incoming tables from the current transform
- confidence: sure

## Dev caches a linked package's old table declaration when its manifest is outside the watcher root
- where: packages/icons-plugin/src/dev.ts:125 (createDevTables.take)
- scenario: An app loads source from an allowed linked package outside the Vite root. Its existing table is watched explicitly. Change that package's `package.json` to point to a different, already existing table, then edit a module in the package so it transforms again. The plugin watches the table but never subscribes to the package manifest, so the manifest edit can leave the package marked as seen and the next transform skips the new declaration.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/dev.ts
- size: function
- cause: the manifest invalidation handler relies on an unwatched file
- confidence: likely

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

<!-- done: 10 findings, files read: 10 -->
