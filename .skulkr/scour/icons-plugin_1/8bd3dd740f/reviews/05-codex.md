## A dev server misses changes to which table an external package declares
- where: packages/icons-plugin/src/dev.ts:123 (createDevTables)
- scenario: Serve a linked package outside Vite's watched root and transform one of its modules so the plugin discovers and watches its declared icons table. Edit that package's package.json to point at a new table, then trigger another transform for the package. The plugin watches the old table but never registers the manifest. Without a manifest event, seenPackages still suppresses discovery, so the new table's glyphs stay unavailable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: package cache invalidation depends on an unwatched manifest
- confidence: sure

## A table rename can leave the old namespace blocking its new owner
- where: packages/icons-plugin/src/catalog.ts:91 (iconCatalog.add)
- scenario: In dev, change package A's table namespace from x to y, then load package B's table for x. The same file remains a layer in x after it is added to y, so B is refused as a conflicting owner. A fresh catalog accepts both current tables. Keeping glyphs dropped during regeneration does not require treating a moved table as a live claim on its old namespace.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: table layers lack reverse membership by file
- confidence: sure

## A nested binding named icon can override the exported icon's namespace
- where: packages/icons-plugin/src/namespace.ts:65 (calledNamespace)
- scenario: A hand-authored icons.gen.ts starts with a helper function containing const icon = scopedIcon('other'), then declares export const icon = scopedIcon('app') at module scope. The walk saves the helper's binding first because both declarations match the exported name. An importer calling icon('save') gets other:save instead of app:save.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: exported binding matched by spelling across scopes
- confidence: sure

## The namespace cache retains generated source after builds are disposed
- where: packages/icons-plugin/src/namespace.ts:76 (namespaceIn)
- scenario: A long-lived build process repeatedly bundles projects from distinct temporary staging directories, as the build fixtures do. Every icons.gen path leaves its full source in the module-level Map even after the bundle closes and the directory is removed. All later plugin instances share that growing cache.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/index.ts
- size: design
- cause: process-wide cache with no eviction or teardown
- confidence: sure

## Esbuild skips icon calls in source with a configured custom extension
- where: packages/icons-plugin/src/index.ts:195 (sourceInclude)
- scenario: An esbuild library assigns loader: { '.component': 'tsx' } and imports a .component file whose TSX calls icon('save') from ./icons.gen. The file is valid esbuild source, but sourceInclude rejects the extension before transform can consult its loader. The library ships the call without an annotation and a downstream trimmed build can omit the glyph.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/loaders.ts
- size: function
- cause: transform admission ignores the esbuild loader
- confidence: sure

## A short import alias hides a generated icons module from resolution
- where: packages/icons-plugin/src/gens.ts:74 (readGens)
- scenario: An app aliases #icons to its ordinary src/icons.gen.ts and writes import { icon } from '#icons' followed by icon('save'). The early text check skips the module before the bundler resolver can return the generated file. The app bundles an unannotated runtime icon call and its trimmed table can omit the glyph.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/index.ts
- size: design
- cause: generated module identity inferred from unresolved spelling
- confidence: sure

## Other plugins' virtual JS modules cannot contribute annotated refs
- where: packages/icons-plugin/src/index.ts:84 (compiledPlugin)
- scenario: A Rollup plugin serves a generated menu from a conventional NUL-prefixed virtual module ID. Its JS exports an annotated 'ui:close' literal to a component. Both icon transform filters reject the ID before inspecting its JS, so the default table can omit ui:close even when another module has already brought in the ui table.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: virtual ID exclusion also applies to external plugins' code
- confidence: sure

## Esbuild can fold a call using a different generated module than it resolves
- where: packages/icons-plugin/src/gens.ts:92 (genFiles)
- scenario: A library has icons.gen.ts beside previously emitted icons.gen.js, and configures esbuild with resolveExtensions: ['.js', '.ts'] to use the emitted JS. If the generated namespace changed between the two files, an extensionless ./icons.gen import resolves to JS, but the plugin's disk fallback checks TS first. The shipped annotated literal has the TS namespace although the configured import resolves to the JS namespace.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/index.ts, packages/icons-plugin/src/loaders.ts, packages/icons-plugin/src/tables.ts
- size: design
- cause: filesystem fallback ignores esbuild resolution settings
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
<!-- done: 8 findings, files read: 10 -->
