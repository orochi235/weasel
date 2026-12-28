## Dev serves removed glyphs from a stale built table even after seeing the package's source
- where: packages/icons-plugin/src/dev.ts:129 (createDevTables.take)
- scenario: A Vite app first transforms the installed build of a package and then imports that same package directory's source icons.gen through an alias. The package's built table still lists a glyph removed from source. Take filters only the tables arriving during the second transform, so the existing built layer still contributes the removed glyph. The production catalog drops that package's built layer whole when the source table is in play.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/catalog.ts
- size: design
- cause: source precedence filters incoming layers only
- confidence: sure

## Watching a package manifest does not discover a changed table declaration in dev
- where: packages/icons-plugin/src/dev.ts:84 (createDevTables.reread)
- scenario: A loaded package changes weaselIcons.table in package.json to point to a different existing file. The watcher callback clears seenPackages and returns without rereading that package or invalidating variants. If the package's JS remains cached, reloading the page can still serve the old table indefinitely. The newly declared file should be read after the manifest edit.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/dev.ts
- size: function
- cause: manifest refresh depends on a later transform
- confidence: sure

## Dev keeps an old namespace layer when a table file switches namespaces
- where: packages/icons-plugin/src/catalog.ts:90 (iconCatalog.add)
- scenario: Regenerate an existing icons.table.json using a new namespace while Vite serves it. add looks up layers only under the new namespace. The same file therefore continues to provide its old namespace through /all and the old namespace variant, and can cause a false ownership conflict if another package claims that namespace. Keeping removed glyphs within a namespace does not require keeping the file registered as its old namespace.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/catalog.ts
- size: function
- cause: file identity indexed only within namespace
- confidence: sure

## An explicitly external icons.gen module is rewritten using a local file
- where: packages/icons-plugin/src/gens.ts:91 (genFiles)
- scenario: A Rollup library marks './icons.gen.js' external while building against a local source or stub of the same name. The resolver returns an external result, but genFiles treats it as unresolved and reads the relative file anyway. The plugin can inline the stub's namespace into the distribution even though external resolution is deferred to the consumer.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/gens.ts
- size: line
- cause: external and unresolved results share a disk fallback
- confidence: sure

## Rollup can reuse rewritten calls after an alias points at a different generated module
- where: packages/icons-plugin/src/index.ts:183 (cachedHook)
- scenario: Reuse a Rollup cache with an alias 'icons.gen' changed from one generated module to another, leaving the old file on disk. The importing module's source is unchanged, so cachedHook tests the old file's namespace and accepts the old rewrite and table. The import may already have been removed by the first rewrite. The cached use should be checked against current resolution.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/index.ts
- size: design
- cause: cached use stores resolved files without their specifiers
- confidence: sure

## An esbuild code loader for a nonstandard extension never reaches the icon transform
- where: packages/icons-plugin/src/index.ts:195 (sourceInclude)
- scenario: An esbuild library configures a code loader such as `loader: { '.component': 'tsx' }` and imports a component with that extension which calls the generated icon helper. Esbuild compiles the component, but the plugin's extension filter rejects the id before transform can consult buildLoaders. The shipped library keeps the call and consumers' trimmed catalogs miss the glyph.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/loaders.ts
- size: function
- cause: extension gate runs before configured loader lookup
- confidence: sure

## JSX HTML entities can hide a library icon ref from re-annotation
- where: packages/icons-plugin/src/literal.ts:28 (jsxText)
- scenario: A JSX-preserving library chunk contains `<Icon name="demo:caf&eacute;" />` and re-annotation has recorded `demo:café` from the library source. The downstream JSX compiler decodes the attribute to the qualified ref, but jsxText recognizes just five XML names, so neither renderChunk nor the stripped-annotation check sees that occurrence. A production consumer can then omit the glyph if this attribute is the only surviving use.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/collect.ts
- size: function
- cause: JSX attribute decoder uses XML's named entity set
- confidence: sure

## A nested local named icon can give the exported icon the wrong namespace
- where: packages/icons-plugin/src/namespace.ts:65 (calledNamespace)
- scenario: An external app's icons.gen.ts defines a helper above its export. The helper declares `const icon = scopedIcon<never>('preview')` locally, and the module exports `const icon = scopedIcon<never>('app')`. The walk binds to the helper's earlier declaration and rewrites consumers' calls with preview instead of app, even though the import refers to the top-level declaration.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/scope.ts
- size: function
- cause: exported binding matched by identifier spelling across scopes
- confidence: sure

## The namespace parse cache retains source from every project built in the process
- where: packages/icons-plugin/src/namespace.ts:76 (namespaceIn)
- scenario: A build host creates and disposes plugin instances for successive project checkouts, each containing generated icon modules. Closing the builds leaves every absolute path and complete generated source in the process-wide map, including paths that have been removed. Each new checkout increases retained memory with no eviction.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/index.ts
- size: design
- cause: unbounded process-wide source cache
- confidence: sure

## A watch build can miss a newly generated source fallback table
- where: packages/icons-plugin/src/catalog.ts:136 (iconCatalog.settle)
- scenario: A package declares a missing dist table and ships an annotated entry that imports no icons.gen module. It already has a generated src/icons.gen.ts, but its adjacent table has yet to be generated. The failing app build watches the manifest and target dist table, plus a directory when allowed. With output in the same package's dist, the directory watch is deliberately excluded, and the missing source fallback path is never registered. Generating src/icons.table.json alone can leave the build failed until another input changes.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/tables.ts
- size: function
- cause: fallback scan only returns tables already on disk
- confidence: sure

## Importing one source icon module suppresses other source fallback tables in its namespace
- where: packages/icons-plugin/src/catalog.ts:40 (tablesFrom)
- scenario: A package declares a dist table which has yet to be built and has two source icon modules with tables in different directories. Both tables have the same owner and namespace and contribute different glyphs. The app imports one generated module, and a package entry carries an annotated ref for a glyph from the other table. declaredTables returns both as source fallbacks, but staleBeside drops both by package and namespace, so the ref fails validation. The second source file is a distinct layer and should still contribute its glyphs.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/tables.ts, packages/icons-plugin/src/dev.ts
- size: function
- cause: stale built copies and distinct source fallback files share a filter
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

<!-- done: 11 findings, files read: 10 -->
