# icons-plugin findings

## Under esbuild, the post-order compiled-module plugin turns every non-JS asset into JS and breaks the library build
- where: packages/icons-plugin/src/index.ts:119 (compiledPlugin)
- scenario: `esbuild.build({ plugins: [weaselIcons.esbuild({ mode: 'library' })], bundle: true, loader: { '.png': 'file', '.svg': 'text' } })` on a module that does `import logo from './logo.png'`. `compiledPlugin`'s `transformInclude` accepts every id that is not a JS/TS source, so it accepts the `.png`. unplugin's esbuild adapter (node_modules/unplugin/dist/index.mjs:544-569) reads the file as UTF-8, calls `transform`, and when `transform` returns `null` it still returns `{ contents: <the UTF-8 text>, loader: guessLoader(path) }`. `guessLoader` maps every extension outside its table to `'js'`, so the PNG bytes, mangled by the UTF-8 decode, get parsed as JavaScript and the build fails. A `.svg`, `.woff2`, `.html` or `.wasm` import fails the same way. What should happen: under esbuild, no other plugin compiles a module to JS before this one, so the plugin is pointless there. It should not register at all (or its `transformInclude` should refuse every id), and the asset should keep the user's loader.
- evidence: read (index.ts compiledPlugin and the factory's returned array; unplugin's esbuild `onTransform`/`onLoad` wrapper, lines 426-465 and 544-569, and `guessLoader$1`, lines 18-37)
- severity: high
- fix: packages/icons-plugin/src/index.ts
- size: line
- cause: a post plugin meant for vite/rollup is also handed to esbuild
- confidence: likely

## Under esbuild, every source module the plugin passes over gets a loader guessed from its extension, which overrides the build's `loader` option
- where: packages/icons-plugin/src/index.ts:229 (weasel-icons plugin object, `esbuild` key)
- scenario: an esbuild library build with `loader: { '.js': 'jsx' }` (a common setup for JSX in `.js` files). The main plugin's `transformInclude` accepts every `.js` file. unplugin returns the file's contents whether or not `transform` changed it, with `loader: plugin.esbuild?.loader ?? guessLoader$1` (unplugin index.mjs:480 and 566), and `guessLoader` gives `'js'` for `.js`. esbuild then parses JSX as plain JS and fails on the first `<Tag>`, in files that never mention an icon. What should happen: a module the plugin does not change keeps the loader the build configured. The plugin's `esbuild` options could pass a `loader` that reads `build.initialOptions.loader` first.
- evidence: read (unplugin index.mjs:477-569)
- severity: medium
- fix: packages/icons-plugin/src/index.ts
- size: function
- cause: unplugin's default loader guess replaces the user's loader map
- confidence: likely

## buildEnd settles the catalog on a failed build, so an unrelated "no package provides the icon namespace" error replaces the real one
- where: packages/icons-plugin/src/index.ts:215 (buildEnd)
- scenario: app mode under vite/rollup/rolldown. A module has a syntax error, or a resolve fails, partway through the build. The bundler calls `buildEnd(error)` with only some modules transformed, and runs no more transforms. `catalog.settle(this)` then checks the refs recorded so far against tables gathered only from the modules transformed so far. An app module naming `ui:close`, whose `@weasel-js/ui` modules were never reached, fails with `no package provides the icon namespace "ui"`. The bundler then reports that error from the hook instead of the original one (rollup rethrows the hook's failure from `hookParallel('buildEnd', [err])`). What should happen: `buildEnd` takes the error argument and skips settling (and pruning) when it is set.
- evidence: read (index.ts buildEnd, catalog.ts settle); the bundler's error propagation is reasoned, not run
- severity: medium
- size: line
- cause: buildEnd ignores its error argument
- confidence: likely

## A watch build (`vite build --watch`, rollup watch) never sees a regenerated icons.table.json, so a redrawn glyph stays stale
- where: packages/icons-plugin/src/catalog.ts:83 (settle) and packages/icons-plugin/src/index.ts:179 (transform)
- scenario: in a watch build, the icon generator redraws `ui:close` and rewrites `packages/ui/src/icons.table.json`. The glyph names are unchanged, so `icons.gen.ts` is not rewritten. The tables are read with `readFileSync` in `tableBeside`/`declaredTables`, and nothing calls `this.addWatchFile` on them, so the watcher triggers no rebuild. The emitted `virtual:weasel-icons` chunks keep the old body until some unrelated source change happens to trigger a rebuild. The dev server covers the same case through `server.watcher.add` and `watchTables`. What should happen: `transform` (or `settle`) calls `this.addWatchFile` for each table it reads, so a table edit rebuilds.
- evidence: read (grep: no `addWatchFile` anywhere in src)
- severity: low
- fix: packages/icons-plugin/src/index.ts, packages/icons-plugin/src/catalog.ts
- size: function
- cause: tables read from disk and never registered as watch files
- confidence: likely

## A dynamic `import('./icons.gen')` is neither followed nor warned about, so its glyphs silently miss a trimmed build
- where: packages/icons-plugin/src/rewrite.ts:52 (rewriteIconCalls)
- scenario: `const { icon } = await import('./icons.gen'); render(icon('undo'));`. The import scan reads only top-level `ImportDeclaration`/`Export*` nodes, so there are no locals and the function returns `null` with no warning. `namespaceOf` is never called for this specifier, so the gen's table is not recorded either. The call stays unrewritten, `core:undo` is never collected, and `virtual:weasel-icons` ships without it. The glyph is missing at run time and the build reports nothing. A namespace import, a default import and a re-export each get the "is not followed" warning; a dynamic import should get the same one.
- evidence: read
- severity: low
- size: function
- cause: ImportExpression not inspected
- confidence: sure

## pnpm-workspace.yaml parsing drops a `packages:` list written at column 0, or one with a column-0 comment inside it
- where: packages/icons-plugin/src/tables.ts:91 (pnpmWorkspacePatterns)
- scenario: this valid YAML:
  ```yaml
  packages:
  - 'apps/*'
  - 'packages/*'
  ```
  Each `- ` line matches `/^\S/`, which resets `inPackages` to false, and the item regex also requires leading whitespace, so the function returns `[]`. `workspacePackageDirs` then returns `[]`, a truthy array, so `reachableTables` treats that directory as the workspace root, stops there, and adds no workspace package's source tables. In dev, a virtual module that loads before those packages' modules are transformed lacks their glyphs, and `virtual:weasel-icons/<namespace>` fails. An indented list with a `# comment` line at column 0 between its items loses every item after the comment, the same way.
- evidence: read
- severity: low
- size: function
- cause: line parser treats any unindented line as the end of the block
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

<!-- done: 6 findings, files read: 12 -->
