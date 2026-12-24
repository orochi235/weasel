## Library re-annotation changes the value of preserved JSX attributes
- where: packages/icons-plugin/src/annotate.ts:44 (annotateRefs)
- scenario: A JSX-preserving library chunk has a recorded `ui:close` ref and an attribute written `name="ui&#58;close"`. When the chunk also contains the plain ref spelling, the scan finds the JSX literal by its decoded value, then wraps the original quotes in an expression. The resulting JS string reads `ui&#58;close` instead of `ui:close`. The annotation should preserve the attribute's decoded value.
- evidence: read
- severity: low
- size: function
- cause: JSX attribute source reused as a JavaScript string
- confidence: sure

## Rewriting a call used as a standalone string expression can turn it into a directive
- where: packages/icons-plugin/src/rewrite.ts:109 (rewriteIconCalls)
- scenario: A JavaScript module imports the typed `icon` and a function begins with `icon('undo'); 'use strict'; return this;`. The call ends the directive prologue in the original code. After the rewrite, both initial statements are strings and the second becomes a strict-mode directive. In a JavaScript function with a default parameter, the same rewrite instead makes valid input a syntax error.
- evidence: read
- severity: low
- size: line
- cause: replacement emits an unparenthesized string expression
- confidence: sure

## A relative generated-module import can be qualified using the wrong file
- where: packages/icons-plugin/src/index.ts:41 (genFiles)
- scenario: In a Vite app with colocated `icons.gen.js` and `icons.gen.ts` that publish different namespaces, an extensionless `./icons.gen` import resolves to the JS file under Vite's default extension order. The plugin bypasses that resolution for relative imports and tries TS first. The rewritten icon names the TS namespace although the imported function qualifies it with the JS namespace.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/tables.ts
- size: function
- cause: independent extension search for relative imports
- confidence: likely

## Watch builds reuse icon calls qualified against an older generated module
- where: packages/icons-plugin/src/index.ts:159 (transform)
- scenario: In a Rollup watch build, a source module imports `icon` from a generated module and calls it with a local name. Edit the namespace in the generated module and regenerate the table without touching the importing module. The importer has no transform dependency on the namespace file and can reuse its cached literal and recorded refs, which still name the old namespace. App mode can then fail against the fresh table instead of qualifying the call again.
- evidence: read
- severity: medium
- size: line
- cause: untracked transform dependency
- confidence: likely

## A comment in a generated module can override its actual scopedIcon call
- where: packages/icons-plugin/src/tables.ts:36 (namespaceIn)
- scenario: A consumer uses the documented handwritten `icons.gen.ts` pattern and leaves a commented `scopedIcon<never>('old-app')` above the real declaration. The regex takes the commented namespace. A local icon name is rewritten to the old namespace and app validation can reject it even though the runtime function and table agree.
- evidence: read
- severity: low
- size: function
- cause: namespace search matches comments
- confidence: sure

## The fallback scan drops templates containing escaped interpolation syntax
- where: packages/icons-plugin/src/collect.ts:57 (collectIconRefs)
- scenario: A module that the parser rejects contains an annotated template such as `/* @icon */ \`ui:\${badge}\``, with a backslash before the dollar in source. The template is a literal naming the glyph whose name contains the characters dollar, open brace, badge, close brace. The fallback rejects it as a substitution and returns no ref, contrary to the fallback's no-drop behavior.
- evidence: read
- severity: low
- size: function
- cause: substitution detection ignores escapes
- confidence: sure

## Small property-run overrides force successful properties to fail coverage assertions
- where: packages/icons-plugin/src/pbt.fixture.ts:8 (runs)
- scenario: Run the existing rewrite property tests with `WEASEL_PBT_RUNS=1` for a quick check. The helper accepts that positive whole number, but the caller still requires more than 60 followed modules after generating exactly one. A successful property assertion still yields a failed test.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/rewrite.pbt.test.ts
- size: function
- cause: absolute coverage thresholds assume the default run count
- confidence: sure

## Regenerating a farther table can overwrite a nearer table's glyphs in dev
- where: packages/icons-plugin/src/dev.ts:80 (createDevTables.watch)
- scenario: Start Vite above two watched workspace source trees that contain copies of the same icon package. The nearer table initially wins for shared glyphs, as the startup scan intends. Regenerate the farther copy's table with a different body for a shared glyph. The watcher accepts it based on namespace and owner alone, and the next virtual load returns the farther glyph. The nearer copy should retain precedence.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/catalog.ts, packages/icons-plugin/src/index.ts, packages/icons-plugin/src/tables.ts
- size: design
- cause: startup ordering is discarded when tables enter the catalog
- confidence: likely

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
