## A local Node loader named `icon` is rewritten as an imported glyph lookup
- where: packages/icons-plugin/src/scope.ts:58 (declaratorNames)
- scenario: Import `icon` from `./icons.gen` and `createRequire` from `node:module`. In a function, use `const icon = createRequire(import.meta.url); return icon('./config.json');`. The local call should load the JSON file. The scope walker omits the local binding and rewrites the call to an icon ref, which in app mode can also fail the missing-glyph check.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: loader exemption applies to every tracked identifier
- confidence: sure

## An exported member in a merged TypeScript namespace loses its shadowing in later blocks
- where: packages/icons-plugin/src/scope.ts:252 (unshadowedUses)
- scenario: Import `icon`, then declare `namespace Labels { export function icon(s: string) { return s.toUpperCase(); } }` followed by `namespace Labels { export const undo = icon('undo'); }`. TypeScript resolves the call to `Labels.icon`, so `undo` should be `UNDO`. Each namespace block gets an independent set of declarations, so the plugin resolves the call to the import and emits a glyph ref instead.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: namespace scopes omit exported members of merged declarations
- confidence: sure

## Parameter decorators lose imported icon references when a parameter uses the same name
- where: packages/icons-plugin/src/scope.ts:221 (unshadowedUses)
- scenario: In a TypeScript app with legacy decorators, import `icon` and use `class Panel { open(@label(icon('ui:close')) icon: string) {} }`, where `label` takes the icon ref and returns a parameter decorator. The decorator expression runs outside the method's parameter scope and should contribute `ui:close` to the trimmed table. The walk visits it with `icon` hidden by the parameter, so the ref is missed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: parameter decorators are traversed in parameter scope
- confidence: likely

## Watch misses the first table generated beside a root-level icons.gen when output goes to dist
- where: packages/icons-plugin/src/outputs.ts:38 (dirFor)
- scenario: Use the documented root-level `icons.gen` in a package running an app watch build that writes to `dist/`. Start before the generator has written the sibling `icons.table.json`, with a source call that names one of its glyphs. The first build fails for the missing table. `dirFor` declines to watch the package root because it contains `dist/`, and the watch setup is left with the nonexistent file alone. The table can then be generated without waking the failed build, although it is outside the output directory.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/index.ts
- size: design
- cause: output exclusion discards the directory watch for unrelated siblings
- confidence: likely

## Namespace lookup can read a different icons.gen from the one esbuild resolves
- where: packages/icons-plugin/src/tables.ts:308 (genFile)
- scenario: Run library mode with esbuild's `resolveExtensions` prioritizing `.js` and an extensionless `./icons.gen` import beside a generated JS module and its TS source. If the files name different namespaces, such as when the JS is still from before a namespace rename, esbuild resolves the JS while the plugin's on-disk scan picks the TS first. The emitted literal names the TS namespace even though the original call would use the JS namespace.
- evidence: read
- severity: medium
- fix: packages/icons-plugin/src/gens.ts, packages/icons-plugin/src/index.ts
- size: design
- cause: filesystem fallback uses a fixed extension order instead of esbuild resolution
- confidence: likely

## Dev startup can fail when a linked package disappears during discovery
- where: packages/icons-plugin/src/tables.ts:159 (packageTables)
- scenario: Start the Vite server while an npm install or workspace relink replaces a package symlink. If the entry passes the package.json existence check and disappears before `lstatSync`, or the target disappears before `realpathSync`, the error escapes startup. The dev caller supplies an unreadable handler that is intended to skip disappeared files, but neither operation uses it. The same race occurs when resolving transitive links.
- evidence: read
- severity: low
- fix:
- size: function
- cause: filesystem races escape the dev discovery error handler
- confidence: sure

## An empty virtual variant path silently loads the default table
- where: packages/icons-plugin/src/virtual.ts:20 (resolvedId)
- scenario: Import `virtual:weasel-icons/` with an empty suffix, for example after a namespace picker falls back to an empty name. The slash form decodes to `USED` and returns the trimmed default table. Custom variants and namespaces cannot have empty names, so the slash form should reject the empty variant as it rejects an unknown variant.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the empty decoded suffix shares the default variant sentinel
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
