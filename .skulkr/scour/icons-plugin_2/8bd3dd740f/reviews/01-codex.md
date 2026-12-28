## A local Node loader named icon is rewritten as the imported icon helper
- where: packages/icons-plugin/src/scope.ts:198 (unshadowedUses)
- scenario: Import the generated icon helper, then inside a server-side function use `const icon = createRequire(import.meta.url); return icon('node:fs');`. The scope walker drops the local binding because its initializer creates a loader. The plugin replaces the require call with the string `'node:fs'` and can fail an app build for the missing icon namespace `node`. The local call should load the Node module.
- evidence: read
- severity: medium
- size: line
- cause: loader-specific shadowing exception applied to icon analysis
- confidence: sure

## An exported binding from an earlier namespace block does not shadow an icon import in a later block
- where: packages/icons-plugin/src/scope.ts:251 (unshadowedUses)
- scenario: With an imported `icon`, write `namespace N { export function icon(s: string) { return s.toUpperCase(); } }` followed by `namespace N { export const label = icon('undo'); }`. TypeScript resolves the second block's call to `N.icon`. The rewrite sees only declarations in the second block, rewrites the call to the imported helper's qualified ref, and changes `label` from `'UNDO'` to that ref.
- evidence: read
- severity: low
- size: design
- cause: scope computed per namespace block without merged exports
- confidence: sure

## Dev discovery drops the built table even when its namespace has no source replacement
- where: packages/icons-plugin/src/tables.ts:146 (packageReach)
- scenario: Link a workspace package that declares a built table for namespace `tools` and has an icons.gen and source table for a different namespace, `ui`. Dev startup discovers the package but returns only its source tables. An early virtual module load misses `tools` even though its table exists and no source table supersedes it. The build catalog's stale-table check preserves built tables for different namespaces.
- evidence: read
- severity: medium
- size: function
- cause: source-table precedence applied to the whole package
- confidence: sure

## Removing an installed package during dev discovery can abort server startup
- where: packages/icons-plugin/src/tables.ts:156 (packageTables)
- scenario: A Vite dev server starts while a workspace dependency install or cleanup replaces a package that discovery just found by its package.json. The subsequent lstat or realpath can throw ENOENT. This escapes the discovery callback and aborts startup, where a package caught mid-removal should be skipped. The dependency walk makes the same unchecked realpath calls on paths it just discovered.
- evidence: read
- severity: low
- size: function
- cause: uncaught filesystem errors between discovery and path resolution
- confidence: sure

## An unrelated createRequire method is mistaken for Node's module loader
- where: packages/icons-plugin/src/scope.ts:98 (loaderIn)
- scenario: In a module with a custom fixture or asset loader, `const require = assets.createRequire(); require('./icons.gen');` calls the asset loader. The scope walker assumes every object with a method of that spelling is Node's module builtin, so it reports a CommonJS icon import and passes the unrelated specifier to icon module discovery. A matching on-disk file can contribute a table even though the source never loads that module.
- evidence: read
- severity: low
- size: design
- cause: loader recognition by method spelling without binding resolution
- confidence: sure

## Type-only namespaces hide runtime icon imports from the rewrite
- where: packages/icons-plugin/src/scope.ts:68 (lexicalNames)
- scenario: In a namespace body, declare `namespace icon { export interface Options {} }` and then write `export const undo = icon('undo');`, with `icon` imported from icons.gen in the outer module. The interface-only namespace contributes a namespace name, with no runtime value, so the call resolves to the outer import in the value space. The walker hides the import anyway, leaving the call unannotated and its glyph liable to be absent from a trimmed app.
- evidence: read
- severity: low
- size: function
- cause: namespace declarations assumed to bind a value
- confidence: likely

## Dev startup skips a linked workspace package's root-level source table when the package also has src
- where: packages/icons-plugin/src/tables.ts:58 (packageSourceTableFiles)
- scenario: Run Vite from an app subdirectory in a workspace. A sibling workspace package puts `icons.gen.ts` and `icons.table.json` at its package root and keeps its implementation in `src/`. Both the workspace scan and the linked-package source scan search only `src/`. The initial virtual module misses the table when the dependency is prebundled and its imports never reach the plugin's transform. A build that follows the source import reads that same table beside the generated module.
- evidence: read
- severity: medium
- size: line
- cause: src existence excludes the rest of the package from table discovery
- confidence: sure

## Files read

packages/icons-plugin/src/outputs.ts
packages/icons-plugin/src/parse.ts
packages/icons-plugin/src/pbt.fixture.ts
packages/icons-plugin/src/rewrite.ts
packages/icons-plugin/src/scope.ts
packages/icons-plugin/src/tables.ts
packages/icons-plugin/src/virtual.ts
packages/icons-plugin/src/walk.ts

<!-- done: 7 findings, files read: 8 -->
