## Library annotation changes the value of preserved JSX attributes
- where: packages/icons-plugin/src/annotate.ts:48 (annotateRefs)
- scenario: A JSX-preserving library chunk contains a bare attribute whose decoded value matches a recorded ref, for example `<Badge icon="core:&#117;ndo" />` for `core:undo`. The plugin wraps the original quoted source in a JS expression, where the entity stays literal. A multiline quoted attribute can likewise become an invalid JS string. The expression should preserve the parsed value.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: JSX attribute source reused as JavaScript string source
- confidence: sure

## A comment between an annotation and its literal drops the ref
- where: packages/icons-plugin/src/collect.ts:40 (annotatedLiterals)
- scenario: `use(/* @icon */ /* explanation */ 'core:undo')` has a valid literal following the marker, but the lookup stops at the explanation comment. A production used variant can omit the named glyph.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: skips whitespace only
- confidence: sure

## Static glyph names accepted by the runtime are discarded as computed calls
- where: packages/icons-plugin/src/rewrite.ts:102 (rewriteIconCalls)
- scenario: A consumer with an icon named `o'clock` can declare it in its icon name union, provide a table entry, and call `icon("o'clock")`. The runtime qualifier accepts the name, but the rewrite reports a computed call and the production used variant drops the glyph.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/pbt.fixture.ts
- size: function
- cause: rejects characters that could be escaped when emitting the literal
- confidence: sure

## A type-only wrapper keeps a statically named glyph out of the used variant
- where: packages/icons-plugin/src/scope.ts:125 (calleeName)
- scenario: A TypeScript consumer calls `(icon satisfies typeof icon)('undo')` or `icon('undo' as const)`. The first form is counted as a non-call reference and the second as computed, although TypeScript erases the wrappers and each names the same glyph as `icon('undo')`.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/rewrite.ts
- size: function
- cause: only some transparent expression wrappers are unwrapped
- confidence: sure

## An escaped bare import specifier bypasses bundler resolution
- where: packages/icons-plugin/src/index.ts:33 (genFiles)
- scenario: Vite maps `@app/icons.gen` to a generated file via an alias. An import written as `'@\u0061pp/icons.gen'` resolves to that file in Vite, but the resolution pass keys its result by the raw spelling. The rewrite then looks up the decoded spelling, misses, and attempts filesystem-relative resolution, so its static glyphs are omitted.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/rewrite.ts
- size: function
- cause: raw source regex and AST use different specifier keys
- confidence: sure

## esbuild's configured JSX loader is honored after the icon parser has already rejected JSX
- where: packages/icons-plugin/src/index.ts:153 (transform)
- scenario: A library sets esbuild's `loader: { '.js': 'jsx' }` and imports its generated icon helper from a JSX-bearing JS module. The plugin passes the configured JSX loader back to esbuild, but its own earlier rewrite parses the same module as plain JS. The library builds with its original icon calls, and an app consuming the compiled output has no annotated refs to collect.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/parse.ts, packages/icons-plugin/src/rewrite.ts, packages/icons-plugin/src/collect.ts
- size: design
- cause: parser grammar is disconnected from the configured loader
- confidence: sure

## Dev ignores edits to a package's declared built icon table
- where: packages/icons-plugin/src/dev.ts:39 (watchTables)
- scenario: A Vite app has a local package in its watched workspace that declares a built icon table in its manifest. Its build emits `dist/icons.table.json` beside a bundled entry rather than a separate `icons.gen`. The catalog can load that table through the manifest, but regenerating it while serving is ignored even if the watcher delivers the change. Loaded variants keep the old glyphs.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/tables.ts
- size: function
- cause: watch handler only recognizes generated-source siblings
- confidence: sure

## A package watch build misses creation of the declared table
- where: packages/icons-plugin/src/tables.ts:56 (declaredTableFiles)
- scenario: An app starts a watch build while an icon package has a source fallback and its manifest's declared dist table has yet to be created. The build registers watches on the source fallback and manifest. Creating the dist table alone does not trigger a rebuild even though that file now takes precedence on the next build.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/catalog.ts
- size: function
- cause: missing declared destination excluded from watch paths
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

<!-- done: 8 findings, files read: 13 -->
