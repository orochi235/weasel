## A local CommonJS loader named icon is rewritten as the imported icon helper
- where: packages/icons-plugin/src/scope.ts:58 (declaratorNames)
- scenario: Import the generated icon helper, then use `const icon = createRequire(import.meta.url); return icon('./settings.json');` inside a function. The declarator is omitted from the function's shadow set, so the transform replaces the JSON load with a qualified icon string. In app mode the fabricated ref can also fail the build.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: loader exemption applied to ordinary imported bindings
- confidence: sure

## A method named createRequire is mistaken for Node's loader factory
- where: packages/icons-plugin/src/scope.ts:109 (loaderIn)
- scenario: A module defines `const require = registry.createRequire();`, where a local registry method returns a typed lookup callback, then calls `require('./icons.gen')`. The method's spelling alone exempts the local binding from shadowing, so the plugin warns about an unsupported CommonJS import and attempts to resolve a module the callback never loads.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: loader factory recognized by spelling without binding provenance
- confidence: sure

## A reopened TypeScript namespace loses the shadow from its earlier exported members
- where: packages/icons-plugin/src/scope.ts:251 (unshadowedUses)
- scenario: Import `icon` from `./icons.gen`, then write `namespace Tools { export function icon(name: string) { return name.toUpperCase(); } } namespace Tools { export const label = icon('save'); }`. TypeScript binds the call to `Tools.icon`, which returns `SAVE`. The second namespace block is scanned in isolation, so the plugin replaces the call with the imported helper's qualified ref.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: namespace shadow sets are local to each declaration
- confidence: sure

## Outputs from an earlier build can disable table watching in a later build
- where: packages/icons-plugin/src/outputs.ts:20 (buildOutputs)
- scenario: Reuse a Rolldown plugin instance for two builds, with the first writing to `pkg/out` and the second writing to a different directory outside `pkg`. If the second build starts watching while `pkg/dist/icons.table.json` is absent, the old output still overlaps the nearest existing ancestor `pkg`, so the watcher cannot pick up the table's first write on backends that skip nonexistent files.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/index.ts
- size: design
- cause: output directories accumulate across build invocations
- confidence: sure

## A catalog-only pnpm workspace file leaves its member packages undiscovered
- where: packages/icons-plugin/src/tables.ts:181 (pnpmWorkspacePatterns)
- scenario: Start Vite in an app inside a pnpm workspace whose YAML contains settings such as `catalog:` and omits `packages:`. pnpm's default includes the packages in subdirectories, but the plugin's startup scan treats that workspace as empty. A sibling package's source tables are missed when the package is aliased from source and has no node_modules link.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: omitted package patterns treated as an explicitly empty set
- confidence: likely

## One source namespace hides an unrelated declared namespace in a linked package
- where: packages/icons-plugin/src/tables.ts:146 (packageReach)
- scenario: A linked package has a source table for its controls and declares a built table for a separate artwork namespace. Dev startup reads the controls table and drops the artwork table despite the namespaces being distinct. An artwork variant requested before any transform reveals the declared table fails, while a production build that encounters those tables can load both.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: source precedence applied to the entire package
- confidence: sure

## Source discovery skips a symlinked generated module beside its table
- where: packages/icons-plugin/src/tables.ts:120 (sourceTableFilesUnder)
- scenario: A workspace package links `src/icons.gen.ts` to a shared generated module and keeps `src/icons.table.json` next to the link. Startup scanning ignores the generated module because a symlink's directory entry is not a file entry. Its table is missing when a virtual variant is requested before a transform discovers it.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: directory entry checked without following file symlinks
- confidence: sure

## Fallback resolution misses a TSX source imported with a .js specifier
- where: packages/icons-plugin/src/tables.ts:307 (genFile)
- scenario: A TypeScript consumer imports `./icons.gen.js` with `icons.gen.tsx` as the only source. TypeScript resolves the explicit .js spelling to .tsx when .ts is absent. When the bundler delegates resolution to the plugin's disk fallback, the fallback checks .ts but never .tsx, leaving the import's calls unrewritten.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: incomplete TypeScript extension substitution
- confidence: sure

## A trailing-slash virtual import silently loads the default catalog
- where: packages/icons-plugin/src/virtual.ts:18 (resolvedId)
- scenario: A typed import of `virtual:weasel-icons/` names an empty variant. The resolver accepts it, then `variantOf` decodes the empty suffix to the sentinel for the default variant, so the build succeeds with the default catalog instead of rejecting an unknown variant as documented.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: empty variant suffix collides with default sentinel
- confidence: sure

## A parameter name hides the imported helper inside a legacy parameter decorator
- where: packages/icons-plugin/src/scope.ts:221 (unshadowedUses)
- scenario: With TypeScript legacy decorators enabled, import `icon` from `./icons.gen` and declare `class Menu { open(@label(icon('save')) icon: string) {} }` with a typed parameter decorator factory `label`. The decorator expression is evaluated in the enclosing scope, so it calls the imported helper. The walker enters the parameter scope before looking at parameter nodes, so the call stays unrewritten and the glyph can be omitted from the trimmed catalog.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: decorator expressions traversed in the parameter binding scope
- confidence: likely

## CommonJS top-level return can prevent generated-module discovery
- where: packages/icons-plugin/src/parse.ts:31 (parseModule)
- scenario: Process a .cjs module with `if (disabled) return; const { icon } = require('./icons.gen.cjs');`. Node permits the early return in its CommonJS wrapper. The source reader only tries ES module grammar, which disallows that return. It reports a parse failure instead of finding the generated module, so the build misses the dependency and its table. The chunk parser already tries more than one source type.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: source parsing forces ES module grammar for CommonJS inputs
- confidence: likely

## Files read

packages/icons-plugin/src/outputs.ts
packages/icons-plugin/src/parse.ts
packages/icons-plugin/src/pbt.fixture.ts
packages/icons-plugin/src/rewrite.ts
packages/icons-plugin/src/scope.ts
packages/icons-plugin/src/tables.ts
packages/icons-plugin/src/virtual.ts
packages/icons-plugin/src/walk.ts

<!-- done: 11 findings, files read: 8 -->
