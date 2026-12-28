## Rewriting a parenthesized statement call can merge it with the preceding keyword
- where: packages/icons-plugin/src/rewrite.ts:91 (rewriteIconCalls)
- scenario: With an imported icon, `if (enabled) show(); else(icon)('undo');` is valid JavaScript and TypeScript. The call starts at the opening parenthesis, and replacing it with `void /* @icon */ 'core:undo'` produces `elsevoid`. The bundler rejects the rewritten module where it should retain a valid else branch. A `do(icon)('undo'); while (false);` body hits the same problem.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing leading separator before inserted keyword
- confidence: sure

## A local CommonJS loader named like an icon import has its calls rewritten as glyphs
- where: packages/icons-plugin/src/scope.ts:59 (declaratorNames)
- scenario: Import `icon` as `load` from `./icons.gen` and import Node's `createRequire`. In a function, bind `const load = createRequire(import.meta.url)` and return `load('./settings.json')`. The scope scan drops the local binding, so library mode replaces the JSON load with an annotated string such as `core:./settings.json`. The local call should remain a module load.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: CommonJS loader exemption applies to all tracked bindings
- confidence: sure

## An unrelated createRequire method makes a custom loader look like Node's require
- where: packages/icons-plugin/src/scope.ts:110 (loaderIn)
- scenario: A caller defines `const mocks = { createRequire: () => (id: string) => fixtures.get(id) }; const require = mocks.createRequire(); require('./icons.gen');`. Even with no import from Node's module package, the plugin discovers an icons.gen dependency and warns it cannot follow the call. If that path exists it also takes in its table, which can cause an unrelated namespace conflict. The lexical binding calls a fixture lookup and should keep the scan from discovering a module load.
- evidence: read
- severity: low
- fix:
- size: function
- cause: loader provenance inferred from method spelling
- confidence: sure

## Reusing a plugin across builds leaves old output directories excluded from watching
- where: packages/icons-plugin/src/outputs.ts:20 (buildOutputs)
- scenario: Reuse one Vite plugin instance, as in plugin.build.test.ts, first building with an output inside a dependency package such as `pkg/out`, then starting a watch build with output elsewhere. If that package declares a table at `pkg/dist/t.json` and `pkg/dist` is still absent, `dirFor` rejects `pkg` because the first build's output directory is still registered. On the watcher configuration exercised by watch.build.test.ts, creating the directory and table then fails to refresh the second build. Only the current build's outputs should disqualify the directory.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/index.ts
- size: design
- cause: output directories accumulate across build invocations
- confidence: likely

## Workspace source packages do not seed discovery of their nested dependencies
- where: packages/icons-plugin/src/tables.ts:236 (reachableTables)
- scenario: In an isolated pnpm workspace, a Vite app aliases a sibling workspace library's source. The library imports an icon-bearing dependency installed through its own `node_modules`, and neither the library nor that dependency is linked into the app's or workspace root's `node_modules`. Startup sees the workspace library's source tables but never walks its manifest dependencies. If Vite pre-bundles the dependency, no transform supplies its table later, so the dev registry misses its glyphs. The workspace package that was found should seed the same dependency walk as an installed package.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dependency walk seeded only by direct node_modules entries
- confidence: sure

## An installed package disappearing during startup aborts dev table discovery
- where: packages/icons-plugin/src/tables.ts:159 (packageTables)
- scenario: Start a dev server while a package is being removed by an install or checkout update. If the package disappears after the manifest existence check, `lstatSync` throws ENOENT. If just the link target disappears, the following `realpathSync` can throw instead. The error escapes the dev startup's unreadable callback and prevents the server from starting. A package that vanished during discovery should be skipped like a directory that vanished during listing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: directory metadata lookup bypasses read error handling
- confidence: sure

## A trailing slash silently selects the default virtual module
- where: packages/icons-plugin/src/virtual.ts:20 (resolvedId)
- scenario: In an app, import `virtual:weasel-icons/` instead of `virtual:weasel-icons`. The slash form is decoded as the empty variant and serves the used glyphs, although the app option rejects an empty custom variant name and the documented slash form requires a named variant. This should fail like any other missing variant.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty suffix shares the default variant sentinel
- confidence: sure

## Valid CommonJS sources can lose dependency discovery under module-only parsing
- where: packages/icons-plugin/src/parse.ts:31 (parseModule)
- scenario: A supported CommonJS source named `entry.cjs` uses a legacy octal string escape such as `'\033[0m'` for terminal output, and also calls `require('./icons.gen.cjs')`. Node reads this as a sloppy script, while the plugin only tries strict ES module grammar. It returns a parse warning and skips discovering the icons.gen dependency, which the require scan is intended to find and whose table can be needed by a virtual variant.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/gens.ts
- size: function
- cause: CommonJS input forced into strict module grammar
- confidence: likely

## A legacy parameter decorator is scanned under the method's parameter bindings
- where: packages/icons-plugin/src/scope.ts:221 (unshadowedUses)
- scenario: In a TypeScript app using experimentalDecorators, import `icon` and define `class Menu { open(@label(icon('undo')) icon: string) {} }`, where `label` returns a parameter decorator. The decorator argument is evaluated outside the method, where `icon` is the import. The scan visits the parameter subtree with that name hidden, so it misses a glyph used by the decorator and can omit it from the trimmed registry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: decorator expressions share parameter initializer scope during traversal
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

<!-- done: 9 findings, files read: 8 -->
