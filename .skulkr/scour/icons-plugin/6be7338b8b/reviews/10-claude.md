## Library-mode annotation check throws on any chunk that is not a strict ES module, if it holds a `\u` or `\x` escape
- where: packages/icons-plugin/src/annotate.ts:10 (unannotated)
- scenario: a library build with `output.format: 'cjs'` or `'umd'` that bundles a sloppy-mode dependency (a legacy octal escape like `'\01'`, a `with` statement, an HTML-like `<!--` comment). The output chunk also contains a `\u`/`\x` escape, which bundled code nearly always does, so the quick bail-out `!ESCAPE.test(code) && …` does not fire. `parseModule` parses it with `sourceType: 'module'` (strict), the parse fails, and `unannotated` throws `cannot check its @icon annotations, the chunk did not parse`. The throw comes from both `renderChunk` and `generateBundle`'s `stripped`, so the build aborts, even when the chunk holds no icon ref at all. It should skip the chunk, or parse a non-ES output format as a script, when no ref text can be present.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/annotate.ts, packages/icons-plugin/src/parse.ts
- size: function
- cause: chunks parsed as strict modules whatever their output format
- confidence: likely

## A `package.json` with a UTF-8 BOM makes every transform under it throw
- where: packages/icons-plugin/src/tables.ts:40 (named), also :30 (declaredTables), :97 (workspacePackageDirs)
- scenario: a package or workspace root whose `package.json` starts with a BOM (Windows editors write one; npm strips it and tolerates the file). `readFileSync(file, 'utf8')` keeps the `﻿`, so `JSON.parse` throws `SyntaxError`. `packageDirFinder` calls `named` for every transformed file's ancestor directories, so every module in that tree fails to transform in app mode, and `reachableTables` throws at dev-server start. The BOM should be stripped before parsing, as npm does.
- evidence: read
- severity: low
- size: line
- cause: BOM not stripped before JSON.parse
- confidence: likely

## `workspacePackageDirs` drops every workspace glob but `dir/*`, so dev prefill misses those packages' tables
- where: packages/icons-plugin/src/tables.ts:100 (workspacePackageDirs)
- scenario: a root `package.json` with `"workspaces": ["packages/**"]` or `["apps/*/packages/*"]` (both valid npm and yarn globs). Each pattern not ending in `/*` is joined as a literal path, which does not exist, so `.filter` drops it silently. `reachableTables` still treats that directory as the workspace root and stops walking there. In dev, the virtual module then first loads without those packages' source tables. The tables arrive only as importers are transformed, and each one triggers `invalidateVariants` and a full page reload. Real globs should expand, or an unsupported pattern should at least be reported.
- evidence: read
- severity: low
- size: function
- cause: hand-rolled glob handles one form only
- confidence: sure

## Files read
packages/icons-plugin/src/annotate.ts
packages/icons-plugin/src/bundlers.ts
packages/icons-plugin/src/catalog.ts
packages/icons-plugin/src/collect.ts
packages/icons-plugin/src/index.ts
packages/icons-plugin/src/parse.ts
packages/icons-plugin/src/pbt.fixture.ts
packages/icons-plugin/src/rewrite.ts
packages/icons-plugin/src/scope.ts
packages/icons-plugin/src/tables.ts
packages/icons-plugin/src/virtual.ts
packages/icons-plugin/src/walk.ts

<!-- done: 3 findings, files read: 12 -->
