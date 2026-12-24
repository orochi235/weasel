## Chunk annotation misses line-continued icon literals
- where: packages/icons-plugin/src/annotate.ts:6 (unannotated)
- scenario: A library records an annotated `core:undo` spelled with a backslash and newline between `core:` and `undo`. If output retains that valid literal spelling and strips the comment, neither the raw substring nor the escape precheck matches. Both reannotation and stripped-output validation skip the chunk, so a downstream app misses the ref.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incomplete escape precheck
- confidence: sure

## Reannotating JSX quoted attributes can change the value or break the chunk
- where: packages/icons-plugin/src/annotate.ts:48 (annotateRefs)
- scenario: A JSX-preserving library chunk has `<Icon name="core&#58;undo" />` and also contains a raw occurrence of the recorded `core:undo` ref. If the parser supplies the decoded JSX attribute value, the plugin wraps the original quoted text in braces. The resulting JavaScript string contains the literal HTML entity spelling instead of the colon. With JSX attributes containing literal newlines or backslashes, the same conversion can produce invalid JavaScript or consume escapes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: JSX attribute source reused as JavaScript string source
- confidence: likely

## A relative bundler alias can send a rewritten call to the wrong namespace
- where: packages/icons-plugin/src/index.ts:41 (genFiles)
- scenario: A Vite or Rollup app aliases `./icons.gen` to a replacement generated module in a different namespace. If the original is on disk, the plugin records its table and emits its namespace even though the bundler resolves the import to the replacement. If the original is absent, the literal call is left unrewritten and its glyph can miss the used variant.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: relative specifiers bypass bundler resolution
- confidence: sure

## A post-compiled JSX module can fail the JavaScript-only parse
- where: packages/icons-plugin/src/parse.ts:14 (parseModule)
- scenario: A compiler for a custom extension emits JSX and leaves JSX lowering to a later transform, or a build preserves JSX. The compiled icon pass uses the original filename, so a module containing a generated import and JSX is parsed as plain JavaScript. A direct literal icon call is skipped, leaving no ref for the used variant.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/index.ts
- size: function
- cause: parse grammar inferred from original extension after compilation
- confidence: likely

## Declared distribution tables are skipped by the dev watcher
- where: packages/icons-plugin/src/dev.ts:41 (watchTables)
- scenario: Rebuild a dependency that declares `./dist/icons.table.json` and bundles its generated helper into its entry point. Even if Vite delivers the table change event, the watcher discards it because the distribution directory has no standalone icons.gen file. The existing virtual variants keep the old glyph bodies and miss newly added glyphs.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/tables.ts
- size: function
- cause: watcher recognizes source tables by adjacency only
- confidence: sure

## A newly generated source table can fail to trigger a watch rebuild
- where: packages/icons-plugin/src/tables.ts:56 (declaredTableFiles)
- scenario: Start a Rollup app watch build with a dependency that declares a distribution table but has yet to produce it. The package is in the graph and no module imports its generated helper directly. When the dependency finishes its build and creates the table, the app is only watching the manifest and any source fallback tables, so the new table alone does not refresh the variants.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/catalog.ts
- size: function
- cause: watch paths derived from existing readable candidates
- confidence: sure

## Package ownership is stale after adding a nearer manifest
- where: packages/icons-plugin/src/tables.ts:68 (packageDirFinder)
- scenario: During a watch session an app moves a feature into its own package by adding a named package.json in the existing directory, then edits an already transformed source file there to use that package's annotated refs. The transform still records the ancestor package from the directory cache and never reads the feature package's declared table. A fresh build resolves the new owner.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/index.ts
- size: function
- cause: directory ownership cache lives across rebuilds
- confidence: sure

## Fallback collection drops escaped template interpolation text
- where: packages/icons-plugin/src/collect.ts:57 (collectIconRefs)
- scenario: Pass the exported collector an otherwise annotated module with syntax the selected grammar cannot parse, containing the source `` /* @icon */ `ui:\${badge}` ``. Its cooked ref is `ui:${badge}`. The fallback rejects the raw dollar-brace substring even though the backslash makes it literal text.
- evidence: read
- severity: low
- fix:
- size: function
- cause: interpolation detection ignores escapes
- confidence: sure

## A local require helper is treated as the CommonJS loader
- where: packages/icons-plugin/src/scope.ts:223 (unshadowedUses)
- scenario: A TypeScript ESM module declares a typed module-level `require` function for its own resource lookup and calls `require('./icons.gen')`. With an icons.gen file present, the transform warns that this is an unsupported loader use that can cause missing glyphs. The same helper declared inside a block is correctly excluded from the warning.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/rewrite.ts
- size: function
- cause: traversal starts without module bindings
- confidence: sure

## Files read

packages/icons-plugin/src/annotate.ts
packages/icons-plugin/src/bundlers.ts
packages/icons-plugin/src/catalog.ts
packages/icons-plugin/src/collect.ts
packages/icons-plugin/src/dev.ts
packages/icons-plugin/src/index.ts
packages/icons-plugin/src/parse.ts
packages/icons-plugin/src/pbt.fixture.ts
packages/icons-plugin/src/rewrite.ts
packages/icons-plugin/src/scope.ts
packages/icons-plugin/src/tables.ts
packages/icons-plugin/src/virtual.ts
packages/icons-plugin/src/walk.ts

<!-- done: 9 findings, files read: 13 -->
