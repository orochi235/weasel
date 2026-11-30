## namespaceIn misses a compiled icons.gen whose call is not spelled `scopedIcon(`
- where: packages/icons-plugin/src/tables.ts:16 (namespaceIn)
- scenario: an app imports `icon` from an icons.gen resolved through the bundler to compiled JS (`genFiles` in index.ts accepts any resolved `.js`). tsc's CommonJS output spells the call `(0, icons_1.scopedIcon)('core')`, and rollup or esbuild output can rename it (`scopedIcon$1('core')`, or a minified name). The regex needs `scopedIcon(` or `scopedIcon<…>(`, so it returns undefined. rewriteIconCalls then treats the import as naming no namespace, leaves every call unrewritten with a warning, and a trimmed app build drops those glyphs from `virtual:weasel-icons`. The namespace should still be read, for instance from the table beside the gen (`tableBeside(gen)?.namespace`), or the regex should allow `)` and a `$n` suffix between the name and the argument list.
- evidence: read
- severity: low
- fix: packages/icons-plugin/src/tables.ts
- size: function
- cause: namespace read by a source-text regex tied to one spelling
- confidence: likely

## workspacePackageDirs drops every workspace pattern except a plain path and `dir/*`
- where: packages/icons-plugin/src/tables.ts:94 (workspacePackageDirs)
- scenario: a root `package.json` with `"workspaces": ["packages/**"]`, `["apps/*-lab"]`, `["packages/*/"]` or `["packages/*/examples/*"]`. None of these ends in `/*` with a literal parent (`'packages/**'.endsWith('/*')` is false), so each is joined as a literal path, fails the `package.json` existence filter and is dropped. In dev, `reachableTables` then never reads those workspace packages' source tables. A `virtual:weasel-icons` variant that loads before any module importing their icons.gen has been transformed is missing their glyphs, and gets them only through the later invalidation and full reload. The patterns should be expanded as globs, or at least `**` and a trailing `/` handled.
- evidence: read
- severity: low
- size: function
- cause: hand-rolled glob subset
- confidence: sure

## A dev transform throws on a table read mid-write, where the table watcher tolerates the same read
- where: packages/icons-plugin/src/index.ts:203 (transform, dev branch), via packages/icons-plugin/src/tables.ts:5 (read / tableBeside)
- scenario: while serving, `icons:gen` rewrites `icons.table.json` at the same moment vite transforms a module that imports the icons.gen beside it (a file save that triggers both, for example). `tablesFrom` → `tableBeside` → `JSON.parse` meets a truncated file and throws a SyntaxError out of `transform`, so the module fails to load with a JSON error. `watchTables` wraps the same read in try/catch and only warns. The transform path should catch a read failure the same way and leave the table to the watcher's `change` event.
- evidence: read
- severity: low
- size: function
- cause: unguarded JSON read on a file another process rewrites
- confidence: likely

## The unparsed-module fallback drops an annotated ref holding a CRLF line continuation
- where: packages/icons-plugin/src/collect.ts:5 (ANNOTATED, used by collectIconRefs)
- scenario: a module that does not parse, in a file with CRLF line endings, holding `/* @icon */ 'core:a\<CR><LF>b'`. `\\[^]` consumes the backslash and CR, then `[^\\\n]` refuses the LF, so the literal never matches and the ref is dropped. The docstring says the fallback "can over-count but never drops one", and `unescape` already maps `\r\n` in SINGLE for this case. The escape alternative should be `\\(?:\r\n|[^])`.
- evidence: read
- severity: low
- size: line
- cause: escape alternative consumes one char of a two-char line terminator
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

<!-- done: 4 findings, files read: 12 -->
