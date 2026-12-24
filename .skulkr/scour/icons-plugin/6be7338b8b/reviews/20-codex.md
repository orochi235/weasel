## A dev-server reload can restore stale glyphs from a built table
- where: packages/icons-plugin/src/dev.ts:80 (createDevTables.watch)
- scenario: A linked workspace package has a fresh source table and an older built table with the same owner and namespace. Startup prefers the source table. Rebuilding the package then emits a change for its built table. If the output directory is watched and also contains the generated module, the callback accepts that table by owner and namespace alone and its older glyphs overwrite source glyphs. The copy served from source should retain precedence across reloads.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/catalog.ts, packages/icons-plugin/src/tables.ts
- size: design
- cause: watch admission loses table provenance
- confidence: likely

## Annotation recovery misses refs split by a template line continuation
- where: packages/icons-plugin/src/annotate.ts:17 (unannotated)
- scenario: A library ref recorded from an annotated template is output as an unannotated template with a backslash-newline between the namespace and glyph. The parsed value still matches the recorded ref, but neither the contiguous text nor a Unicode or hex escape occurs. Both annotation recovery and final bundle validation skip the chunk, so the app trims the glyph.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/collect.ts
- size: line
- cause: incomplete source prefilter
- confidence: sure

## The fallback scanner drops valid template refs containing an escaped interpolation opener
- where: packages/icons-plugin/src/collect.ts:57 (collectIconRefs)
- scenario: An annotated no-substitution template spells a ref such as `ui:\${status}` in a module that reaches the fallback parser path. The raw substring check sees `${` and discards the ref even though the backslash prevents interpolation. The regex fallback is meant to retain annotated literals the parser could not read.
- evidence: read
- severity: low
- size: function
- cause: interpolation check ignores escapes
- confidence: sure

## Explicit esbuild loaders control emitted code but not icon parsing
- where: packages/icons-plugin/src/index.ts:155 (transform)
- scenario: A library build sets the supported esbuild loader option `{ '.js': 'jsx' }` and puts a JSX component with a direct imported `icon('undo')` call in a .js file. The loader callback returns JSX, but rewrite parsing still selects JS from the path and skips the call on a parse error. The library builds with a runtime call, so a downstream trimmed app cannot collect its glyph.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/parse.ts, packages/icons-plugin/src/rewrite.ts, packages/icons-plugin/src/collect.ts
- size: design
- cause: parser and bundler use different grammars
- confidence: sure

## Relative generated-module imports ignore bundler resolution
- where: packages/icons-plugin/src/index.ts:40 (genFiles)
- scenario: A Rollup or Vite app aliases `./icons.gen` to another generated file to select a build flavor. The plugin qualifies calls against the local on-disk file while the bundler resolves the actual import to the aliased file. A shared bare glyph such as `close` can ship and display the original namespace's glyph instead of the selected flavor's glyph.
- evidence: read
- severity: medium
- size: function
- cause: filesystem lookup bypasses resolver
- confidence: sure

## Watch builds keep callers qualified against the previous generated namespace
- where: packages/icons-plugin/src/index.ts:155 (transform)
- scenario: Start an app watch build with a source module calling `icon('close')`; then regenerate the same icons.gen file and its table with a renamed namespace. Rollup can reuse the unchanged importer's transform. The catalog rereads the new table but validates against the old, cached qualified ref, so the watch build fails for a missing namespace while a fresh build succeeds.
- evidence: read
- severity: medium
- size: design
- cause: generated namespace read is an untracked transform dependency
- confidence: sure

## A discarded call can expose a use-strict directive and break parsing
- where: packages/icons-plugin/src/rewrite.ts:109 (rewriteIconCalls)
- scenario: A fixture or benchmark uses `function f(x = 1) { icon('undo'); 'use strict'; return x; }` in a module that imports the generated icon helper. The original parses because the call ends the directive prologue. Replacing the call with a bare string makes the following string a directive, which is a syntax error for a function with default parameters.
- evidence: read
- severity: low
- size: line
- cause: replacement changes expression statement into directive
- confidence: sure

## A custom variant named with a Vite query delimiter cannot load normally
- where: packages/icons-plugin/src/index.ts:118 (weaselIcons)
- scenario: An app configures `variants: { 'picker?raw': {} }` and imports the documented virtual path for that name. Vite also interprets the suffix as its raw-module query, so the ID can be handled as a raw request instead of the configured variant. The option accepts the key and gives no diagnostic for the reserved URL syntax.
- evidence: read
- severity: low
- size: design
- cause: variant validation ignores module ID syntax
- confidence: likely

## Dev reload skips changes to tables declared only in package manifests
- where: packages/icons-plugin/src/dev.ts:39 (watchTables)
- scenario: A local package is served from built output and declares its table through weaselIcons.table. The dev catalog loads the declared file, but when that file is regenerated without an icons.gen sibling in the output directory, the watcher returns before attempting to update the catalog. An already loaded variant keeps the old glyphs until restart.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/tables.ts
- size: function
- cause: watch filter only recognizes source table layout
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
