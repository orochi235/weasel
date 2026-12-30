## Source-mode inspector keeps stale links for edits to unserved package files
- where: apps/draw/vite-plugin-source-index.ts:68 (sourceIndexPlugin)
- scenario: Start Draw with `WEASEL_CALLBACK_SOURCE=1` and open the Bundle Inspector. Move the declaration of an indexed tool in a package file that Draw has never requested. Draw's Vite root is `apps/draw`, and source mode disables prebundleWorkspace's package watches. Building the index reads package files directly from disk, and subscribing to watcher events alone does not add those files to the watch. The inspector keeps its old declaration line until the server or index is refreshed independently.
- evidence: read
- severity: medium
- size: line
- cause: indexed package directories omitted from the watcher
- confidence: sure

## Shape schema cache misses edits to the imported pose declaration in source mode
- where: apps/draw/vite-plugin-trait-schemas/extract.ts:25 (watchedFilesFor)
- scenario: With `WEASEL_DEV_SOURCE=1`, load the inspector, then change `FramedRect` in `packages/geom/src/poseFrame.ts` while working on insert bounds. The shape extractor follows `extent.bounds` through `Bounds` to that imported interface and emits its properties, but the watcher predicate excludes the file even if Vite emits its change. The shape panels keep the previous pose rows until another edit clears the schema cache or the server restarts.
- evidence: read
- severity: low
- size: design
- cause: watch set excludes extractor type dependencies
- confidence: sure

## The source index drops factory docs whose last line ends with text and a closing delimiter
- where: apps/draw/vite-plugin-source-index/exportInfo.ts:9 (readJsdocAbove)
- scenario: Open the Bundle Inspector's `createInsertOp` or `createDeleteOp` factory. Both declarations have multiline JSDoc with prose before the closing delimiter on the final line. The index's multiline branch requires that line to equal `*/`, and its single-line branch requires the opening delimiter on the same line. It returns null, so the factory detail omits documentation present at the linked source.
- evidence: read
- severity: low
- size: function
- cause: multiline JSDoc requires a delimiter-only last line
- confidence: sure

## Ops schema drops fields from an inline args object
- where: apps/draw/vite-plugin-trait-schemas/extract-ops.ts:53 (paramsOf)
- scenario: The existing `extractOps` test for trailing parameters passes a valid re-exported `createFooOp(args: { id: string }, scale = 2, then?: () => void)`. The schema correctly lists the two trailing parameters but returns no args fields, so the inspector would say the factory takes no arguments under Arguments despite its required `id`. The same object written as a named type alias yields the expected field.
- evidence: read
- severity: low
- size: line
- cause: parameter type gate excludes inline object literals
- confidence: sure


## A reused Playwright server's optimizer cache can be deleted by a second run
- where: apps/draw/tests-e2e/playwright.config.ts:39 (defineConfig)
- scenario: Outside CI, start the Draw suite with `DRAW_E2E_PORT` set, then run an individual Draw spec on the same port while the suite is still running. Playwright reuses the first suite's server. Both configurations name the same per-port cache, and the second invocation's global teardown removes that directory while the first invocation's server is still serving optimized modules from it. Subsequent requests in the first suite can fail to load those modules.
- evidence: read
- severity: low
- size: line
- cause: cache teardown assumes the invocation owns any server on its port
- confidence: sure

## Add-pref test accepts focus stranded on the toolbar
- where: apps/draw/tests-e2e/asset-editor.spec.ts:60 (Add pref test)
- scenario: Select Grid density and add Grid color. If closing the modal simply restores focus to its Add pref trigger, the test passes because that button is outside the document body element itself. The user is left on the toolbar, so the next tree navigation key does not continue from the newly selected row. The focus assertion should identify the intended editing target.
- evidence: read
- severity: low
- size: line
- cause: assertion accepts any focused element other than body
- confidence: sure

## The Shown if test never checks what happens when the condition holds
- where: apps/draw/tests-e2e/asset-editor.spec.ts:175 (Shown if test)
- scenario: Add a Show grid condition to Snap to grid with Show grid off. A preview that hides every conditional row unconditionally passes, since the test only checks that the hidden badge count rises by one. It also accepts the badge appearing on another row. Turning Show grid on and checking the Snap to grid row itself would verify that the new condition controls the intended row in both states.
- evidence: read
- severity: low
- size: function
- cause: assertion checks a global badge count in only one condition state
- confidence: sure

## Files read

apps/draw/icons/actions.mjs
apps/draw/icons/index.mjs
apps/draw/tests-e2e/asset-editor.spec.ts
apps/draw/tests-e2e/delete-undo-zorder.spec.ts
apps/draw/tests-e2e/playwright.config.ts
apps/draw/vite-plugin-callback-source.ts
apps/draw/vite-plugin-source-index.ts
apps/draw/vite-plugin-source-index/exportInfo.ts
apps/draw/vite-plugin-trait-schemas.ts
apps/draw/vite-plugin-trait-schemas/extract-gestures.ts
apps/draw/vite-plugin-trait-schemas/extract-node.ts
apps/draw/vite-plugin-trait-schemas/extract-ops.ts
apps/draw/vite-plugin-trait-schemas/extract-shapes.ts
apps/draw/vite-plugin-trait-schemas/extract.ts
apps/draw/vite.config.ts

<!-- done: 7 findings, files read: 15 -->
