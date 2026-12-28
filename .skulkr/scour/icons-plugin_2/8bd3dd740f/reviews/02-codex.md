## CommonJS source is parsed only as an ES module
- where: packages/icons-plugin/src/parse.ts:31 (parseModule)
- scenario: A bundled `.cjs` file contains a sloppy-mode identifier such as `var await` (the script-only syntax already covered by annotate.test.ts) and loads `./icons.gen.cjs` with `require`. The source pass rejects the file and returns no imports, so the generated module never supplies its adjacent table through that use.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/gens.ts
- size: function
- cause: source parsing hardcodes the module source type
- confidence: sure

## A constructor parameter can hide the imported icon inside its own decorator
- where: packages/icons-plugin/src/scope.ts:221 (unshadowedUses)
- scenario: In a legacy-decorator TypeScript project, `constructor(@inject(icon('undo')) public icon: string) {}` uses the imported generated `icon` when the parameter decorator is evaluated, outside the constructor. The walker treats the parameter as already in scope for its decorator, leaving the call and its glyph out of the rewrite and collection.
- evidence: read
- severity: medium
- size: function
- cause: parameter decorators are traversed with the parameter binding scope
- confidence: sure

## A merged namespace can have its own icon call rewritten as an imported icon
- where: packages/icons-plugin/src/scope.ts:251 (unshadowedUses)
- scenario: After importing generated `icon`, a TypeScript file declares `namespace Panel { export function icon(s: string) { return s.toUpperCase(); } }` followed by `namespace Panel { export const label = icon('undo'); }`. TypeScript resolves the call to `Panel.icon`, but the plugin replaces it with the imported namespace's icon ref.
- evidence: read
- severity: low
- size: design
- cause: namespace scopes only include declarations from the current block
- confidence: sure

## Transitive dev table discovery skips dependencies of unlinked workspace packages
- where: packages/icons-plugin/src/tables.ts:236 (reachableTables)
- scenario: An app resolves a workspace library from source through a Vite alias. The library is not linked into a scanned node_modules and uses an icon dependency installed in its own node_modules. If Vite prebundles that dependency, its icon calls do not reach the plugin. Startup scans the workspace library's source but never follows its manifest dependencies, so its dependency's glyphs are missing from the initial dev catalog.
- evidence: read
- severity: medium
- size: line
- cause: the dependency walk is seeded only from node_modules entries
- confidence: sure

## Dev startup skips a source table beside a symlinked generated module
- where: packages/icons-plugin/src/tables.ts:120 (sourceTableFilesUnder)
- scenario: A workspace package symlinks its generated icons.gen.ts from a shared generation directory and has a valid icons.table.json beside the link. If Vite prebundles the consumer, startup needs the table before a transform reveals it. Startup rejects the symlink because the Dirent is not a regular file, although the transform-side table lookup accepts a generated module path and the dev watcher checks the same directory by filename alone.
- evidence: read
- severity: low
- size: function
- cause: discovery ignores file symlinks
- confidence: sure

## Removing a dependency during startup can abort the entire dev catalog scan
- where: packages/icons-plugin/src/tables.ts:269 (dependenciesOf)
- scenario: During a parallel workspace reinstall, a link seen in the node_modules scan disappears before the transitive scan canonicalizes its path. The unguarded realpathSync throws ENOENT and Vite startup fails even with an unreadable callback. The same race applies when following a transitive hit and when reading a just-discovered package's symlink.
- evidence: read
- severity: low
- size: function
- cause: package path probes bypass scan error handling
- confidence: sure

## A local factory called createRequire is mistaken for Node's loader
- where: packages/icons-plugin/src/scope.ts:99 (loaderIn)
- scenario: An app test defines a local `createRequire` factory that returns a fixture lookup, binds `const require = createRequire(fixtures)`, and calls `require('./icons.gen')` to look up a fixture key. The source scan treats the call as a real module load, issues the missing-rewrite warning, and can resolve and add a real table if the fixture key also names a file on disk.
- evidence: read
- severity: low
- size: design
- cause: loader recognition follows the final identifier spelling without verifying its binding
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
