## Single-file output suppresses watches in unrelated source directories
- where: packages/icons-plugin/src/outputs.ts:21 (buildOutputs)
- scenario: A Rollup watch build writes `output.file: 'bundle.js'` at the package root and starts before `src/icons.table.json` exists. The missing table's nearest directory is `src`, which the bundle never writes under. Flattening the output file to its parent makes line 38 reject that safe directory watch, so on a watcher that ignores absent paths, generating the table does not restart the failed build.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: single-file outputs represented as entire output directories
- confidence: sure

## A shadowing CommonJS loader is rewritten as an icon reference
- where: packages/icons-plugin/src/scope.ts:59 (declaratorNames)
- scenario: A module imports `icon as load` from its generated icon module. A function inside it declares `const load = createRequire(import.meta.url)` using Node's factory and returns `load('./config.json')`. The scope pass drops the local binding, then the rewrite turns the actual JSON load into a qualified icon literal. App mode can fail on the bogus ref, while library mode can publish the changed return value.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: CommonJS loader exception shared by imported-icon and global-require lookup
- confidence: sure

## Calls through a named createRequire alias go unnoticed
- where: packages/icons-plugin/src/scope.ts:98 (loaderIn)
- scenario: An ESM file declares `const requireFromHere = createRequire(import.meta.url)` from `node:module` and loads `requireFromHere('./icons.gen.cjs')`. The loader predicate only exempts declarations from shadowing checks. The scan in gens.ts still only visits a callee spelled `require`, so the plugin neither warns about the unsupported icon use nor records its table through that load.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/gens.ts
- size: design
- cause: loader detection discards binding identity
- confidence: sure

## Parameter decorators lose references to imported icons
- where: packages/icons-plugin/src/scope.ts:222 (unshadowedUses)
- scenario: With TypeScript legacy decorators, import `icon` from a generated module and declare a method with parameter `@label(icon('undo')) icon: string`, where label returns a parameter decorator. The decorator expression runs outside the method's parameter scope and reads the imported function. Visiting the decorator with the parameter names hidden skips the icon call, so the trimmed build misses its glyph.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: decorator expressions visited in parameter scope
- confidence: likely

## Reopened TypeScript namespaces can have calls to their own functions rewritten
- where: packages/icons-plugin/src/scope.ts:253 (unshadowedUses)
- scenario: A module imports the generated `icon`, declares `namespace Local { export const icon = (s: string) => s.toUpperCase(); }`, then reopens `namespace Local { export const label = icon('undo'); }`. TypeScript resolves that call to `Local.icon`, which returns `UNDO`. The scope walker builds each namespace block's scope independently, so the generated literal is used in its place.
- evidence: read
- severity: low
- fix:
- size: design
- cause: merged namespace exports absent from sibling block scopes
- confidence: sure

## Valid sloppy CommonJS modules send icon annotation collection through the text fallback
- where: packages/icons-plugin/src/parse.ts:31 (parseModule)
- scenario: A bundled .cjs dependency uses a legacy octal escape and has example text in a template literal containing `/* @icon */ 'ui:example'`. Its valid CommonJS source fails module-mode parsing due to the escape. The fallback annotation scan counts the example as a real ref, and app mode can fail because there is no such glyph. Parsing this input in its CommonJS grammar would let the AST distinguish the example text from a comment.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/collect.ts, packages/icons-plugin/src/gens.ts
- size: function
- cause: CommonJS inputs forced through strict ES module grammar
- confidence: sure

## An app at its workspace root loads icon tables from excluded packages
- where: packages/icons-plugin/src/tables.ts:233 (reachableTables)
- scenario: A root-level app has workspace patterns `["packages/*", "!packages/archive"]` and the excluded archive contains a copy of an icon namespace claimed by a current package under a different owner. The app's initial recursive source scan takes the archive table before workspace patterns apply, and catalog population can fail on the two owners. The archive should stay excluded.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: recursive app scan crosses package boundaries before workspace filtering
- confidence: sure

## A disappearing installed package can abort dev table discovery
- where: packages/icons-plugin/src/tables.ts:158 (packageTables)
- scenario: Starting the dev server while a dependency install replaces a linked package lets reachableTables see its package.json before the link is removed. The following lstatSync or realpathSync throws outside the unreadable-file path, aborting the entire scan instead of skipping the transiently unavailable package and keeping the other tables.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unguarded link inspection after existence check
- confidence: sure

## TypeScript's .js specifier fallback skips an existing .tsx generator
- where: packages/icons-plugin/src/tables.ts:307 (genFile)
- scenario: A TypeScript consumer imports `./icons.gen.js` from a generated `icons.gen.tsx`, and the build gives the plugin no resolver result for that specifier. TypeScript can resolve the .js spelling to the .tsx source. The plugin searches the explicit file and its .ts equivalent but skips .tsx, so the import goes unrewritten and the table is missed through that use.
- evidence: read
- severity: low
- fix:
- size: function
- cause: incomplete JavaScript extension substitution
- confidence: sure

## The virtual module accepts a trailing slash as the default variant
- where: packages/icons-plugin/src/virtual.ts:20 (resolvedId)
- scenario: An import of `virtual:weasel-icons/` with an empty variant suffix resolves successfully and returns the used-icon table. The documented used-icon id has no slash, and empty variant names are reserved. Accepting the slash form silently masks an empty interpolated variant and allows a second module identity for the same default table.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty suffix decodes to the default variant sentinel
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

<!-- done: 10 findings, files read: 8 -->
