## Library reannotation changes JSX attributes containing entities
- where: packages/icons-plugin/src/annotate.ts:48 (annotateRefs)
- scenario: A JSX-preserving library chunk contains an attribute such as `glyph="core:a&amp;b"` whose decoded value matches a recorded ref. The plugin wraps the raw attribute in braces, making JavaScript read the literal text `core:a&amp;b` instead of JSX decoding it to `core:a&b`. The corresponding stripped-annotation check can then miss the original ref.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/annotate.ts
- size: function
- cause: JSX source text reused as a JavaScript string
- confidence: sure

## A dev server skips updates to a package's declared built table
- where: packages/icons-plugin/src/dev.ts:38 (watchTables)
- scenario: A local library declares `dist/icons.table.json` and bundles the generated helper into its entry point. The dev app loads the declared table, then rebuilding the library changes a glyph body in that watched table. The change handler exits because no standalone icons.gen file is beside it, and the package's next transform skips its declared tables as already seen. The virtual module keeps the old body.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/dev.ts
- size: function
- cause: watcher requires a standalone generated helper
- confidence: sure

## Rewriting bypasses bundler resolution for relative aliases
- where: packages/icons-plugin/src/index.ts:41 (genFiles)
- scenario: A Vite config aliases the relative specifier `./icons.gen` to a shared generated module. An importer also has its own `./icons.gen.ts`. Vite loads the shared helper, while the plugin rewrites `icon('undo')` with the local helper's namespace and records the local table. The resulting icon can differ from the one the imported function returns.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/index.ts
- size: function
- cause: filesystem lookup bypasses bundler resolution
- confidence: sure

## The esbuild adapter parses JSX in .js using the wrong grammar
- where: packages/icons-plugin/src/index.ts:153 (transform)
- scenario: An esbuild library uses the supported loader option `{ '.js': 'jsx' }` and calls an imported generated icon inside a JSX component. The adapter passes the configured loader back to esbuild, but the rewrite chooses plain JS from the filename and leaves the call intact after a parse error. The library builds without an annotated ref for the consuming app.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/index.ts, packages/icons-plugin/src/parse.ts
- size: function
- cause: rewrite grammar ignores the configured loader
- confidence: sure

## The fallback collector drops escaped template interpolation markers
- where: packages/icons-plugin/src/collect.ts:57 (collectIconRefs)
- scenario: In a module that falls back to scanning, a static annotated template containing `core:\${badge}` names the literal ref `core:${badge}`. The substring test discards it as a substitution, even though the escape makes the dollar sign literal and the parsed path would collect it.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/collect.ts
- size: function
- cause: interpolation test ignores escaping
- confidence: sure

## The template fixture changes carriage returns in generated names
- where: packages/icons-plugin/src/pbt.fixture.ts:39 (templated)
- scenario: When the grapheme name generator supplies a carriage return or CRLF, the template fixture emits it literally. JavaScript cooks both forms to LF, so this fixture supplies a different name from the one it was asked to encode. The rewrite property's whitespace filter masks that mismatch by treating both values as dynamic.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/pbt.fixture.ts
- size: line
- cause: raw template line endings normalize during parsing
- confidence: likely

## Watch builds cache rewritten refs across generated namespace changes
- where: packages/icons-plugin/src/index.ts:159 (transform)
- scenario: In a Rollup watch build, an unchanged module calls `icon('undo')`. The icon generator changes its namespace in both icons.gen and the table, keeping the name `undo`. Rollup can reuse the unchanged importer's cached transform, so its recorded ref still names the old namespace while settlement reads the new table. The rebuild fails even though a clean build rewrites the same call successfully.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/index.ts
- size: design
- cause: transform cache omits the generated namespace dependency
- confidence: likely

## A transient manifest write can abort a dev transform
- where: packages/icons-plugin/src/tables.ts:54 (declaredTableFiles)
- scenario: A package manifest is valid when the dev server starts and is temporarily empty as a tool rewrites it. A first transform of that package reaches declared-table discovery during the write. The manifest parse throws outside the unreadable callback, and the package remains marked seen, so a later transform can also skip that package's table after the manifest is valid again.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/tables.ts, packages/icons-plugin/src/dev.ts
- size: function
- cause: manifest discovery bypasses the retry callback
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
