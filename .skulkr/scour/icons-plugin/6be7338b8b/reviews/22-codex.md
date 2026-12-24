## A TypeScript assertion around an icon literal silently leaves its glyph out
- where: packages/icons-plugin/src/rewrite.ts:28 (literalArg)
- scenario: A TypeScript app writes `icon('undo' as const)` with the generated named import. The argument is a TSAsExpression, so the call stays in the source as a dynamic use and the default table omits undo even though its name is fixed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: literal detection stops at erased syntax
- confidence: sure

## Rewriting a leading icon call can turn the next string into a directive
- where: packages/icons-plugin/src/rewrite.ts:109 (rewriteIconCalls)
- scenario: A library entry begins `icon('undo'); 'use client'; export const x = 1;`. The second statement originally has no directive semantics. Replacing the first with a bare annotated string adds both strings to the directive prologue, changing how a directive-aware bundler handles the module.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unparenthesized string replacement in statement position
- confidence: sure

## A relative icons.gen import can be rewritten using a different file from the one the bundler loads
- where: packages/icons-plugin/src/index.ts:41 (genFiles)
- scenario: A Vite consumer defines an alias for './icons.gen' to swap icon sets in one build. Vite resolves the alias while the plugin reads the on-disk sibling, rewriting calls to the sibling's namespace and supplying that sibling's table. The emitted literal names the wrong icon set.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: relative specifiers bypass bundler resolution
- confidence: sure

## The collection fallback drops a template containing an escaped interpolation opener
- where: packages/icons-plugin/src/collect.ts:57 (collectIconRefs)
- scenario: Collect from a temporarily invalid module containing an annotated template spelling `ui:\${count}` with the dollar escaped. It is a static name, but the fallback drops it because the raw body contains the interpolation opener. Parsing the same annotation in a valid module collects it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: interpolation detection ignores escapes
- confidence: sure

## Regenerating a manifest-declared icon table can leave Vite serving stale glyphs
- where: packages/icons-plugin/src/dev.ts:38 (watchTables)
- scenario: A workspace package declares `weaselIcons.table: './t.json'` as in plugin.hooks.build.test.ts. Vite loads its initial glyphs through package discovery. Updating a glyph body in t.json while serving never invalidates the loaded variants because the watcher rejects the filename. A declared icons.table.json also misses reload if it has no generated module beside it.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/tables.ts, packages/icons-plugin/src/index.ts
- size: design
- cause: reload eligibility uses generated filenames instead of discovered table paths
- confidence: sure

## Build watch misses the arrival of a manifest's configured table
- where: packages/icons-plugin/src/catalog.ts:100 (settle)
- scenario: Start a watch build with a package declaring `./dist/icons.table.json` while only the fallback source table exists, as supported by declaredTableFiles. Build the package so the declared table appears later, with no importing module or fallback file changing. The watcher was only given the manifest and currently selected source files, so the new preferred table cannot trigger a rebuild.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/tables.ts
- size: function
- cause: watch dependencies omit absent preferred paths
- confidence: sure

## A type-only inline icon import can read a table and fail an otherwise valid build
- where: packages/icons-plugin/src/rewrite.ts:64 (rewriteIconCalls)
- scenario: A TypeScript app uses `import { type icon as IconFactory } from './vendor/icons.gen'` solely for a type query, with the vendor module erased from the runtime graph. The plugin resolves and records vendor's generated file before checking its specifier's importKind. Its table can conflict with the real owner of the namespace and fail the app build even though the import carries no runtime icon use.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: table discovery precedes inline type import filtering
- confidence: sure

## Re-annotation can keep glyphs whose icon uses were removed
- where: packages/icons-plugin/src/annotate.ts:30 (unannotated)
- scenario: A library exports an icon-using component and a string-keyed settings map. The component uses `icon('undo')` from core's generated module and is tree-shaken from a library chunk, while the map's unrelated `'core:undo'` key remains. The plugin recorded the component's ref before tree shaking and attaches its annotation to the settings key. The downstream app now ships undo even though it uses only the settings map.
- evidence: read
- severity: low
- fix:
- size: design
- cause: annotation recovery matches values without tracking provenance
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
