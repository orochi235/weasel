## A dynamic `import()` or `require()` of an icons.gen module goes unrewritten with no warning
- where: packages/icons-plugin/src/rewrite.ts:55 (rewriteIconCalls)
- scenario: `const { icon } = await import('./icons.gen'); icon('undo')`, or a lazy route module doing the same, in app mode. The import loop reads only top-level `ImportDeclaration`/`Export*Declaration` nodes, so `locals` stays empty and the function returns null at line 74 without calling `warn`. Nothing collects `core:undo`, the trimmed `virtual:weasel-icons` leaves the glyph out, and the icon is missing at run time. The namespace, default and re-export forms of the same module each get the "is not followed … can miss a trimmed build" warning (lines 51, 64, 65, 72); the dynamic form should get it too.
- evidence: read (no test in `packages/icons-plugin/src` uses `import(` or `require(`)
- severity: medium
- fix: packages/icons-plugin/src/rewrite.ts, packages/icons-plugin/src/scope.ts
- size: function
- cause: only static module syntax is checked for unfollowed forms
- confidence: sure

## buildEnd prunes and settles the catalog on the partial module graph of a failed build
- where: packages/icons-plugin/src/index.ts:212 (buildEnd)
- scenario: under `rollup -w` or `vite build --watch`, a syntax error in one module fails a rebuild. Rollup still calls `buildEnd(error)`, and `getModuleIds()` lists only the modules loaded before the failure, so `catalog.keep(live)` and `library.keep(live)` drop the records of every module not yet reached. After the error is fixed, the next build serves the unchanged modules from rollup's transform cache, so `transform` never records them again. Their refs are gone: app mode's default variant leaves out their glyphs without failing, and library mode stops annotating their refs in `renderChunk`. Separately, `catalog.settle` on the partial graph can throw "icon … is not in …'s table" or "no package in this build provides …" through `ctx.error`. That replaces the real error rollup was about to report, because a throw from `buildEnd` takes over from the build's own error. The hook ignores its `error` argument; with an error it should skip `keep` and `settle`.
- evidence: read (rollup's build calls the buildEnd hooks with the error and then rethrows, so a throw from the hook wins)
- severity: medium
- size: line
- cause: buildEnd ignores its error argument
- confidence: likely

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

<!-- done: 2 findings, files read: 12 -->
