## The asset editor layout test can pass with panes clipped outside the viewport
- where: apps/draw/tests-e2e/asset-editor.spec.ts:141 (every pane fits the window)
- scenario: A layout regression puts the Attributes or Live preview pane below the viewport and the app shell clips the overflow. The test passes because scrolling the window still returns zero, even though the clipped pane is inaccessible. The test should check the pane bounds as well as the document scroll.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: window scroll used as a proxy for pane visibility
- confidence: sure

## A local Playwright run can silently test a different checkout
- where: apps/draw/tests-e2e/playwright.config.ts:39 (local webServer configuration)
- scenario: Run the suite locally with DRAW_E2E_PORT set to a port already serving another checkout's Draw app. Its /weasel/draw/ responds successfully, so Playwright reuses it and reports results against that checkout. Testing an existing server is already available explicitly through DRAW_E2E_URL.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: implicit server reuse on an explicitly selected port
- confidence: sure

## The condition test passes when a newly conditional pref never becomes available
- where: apps/draw/tests-e2e/asset-editor.spec.ts:166 (a Shown if condition hides the pref in the preview until it holds)
- scenario: A regression makes the condition added to Snap to grid always evaluate false. The test passes because it only checks that the global count of hidden markers increased while Show grid is off. It should identify the marker on Snap to grid and verify it clears when Show grid is turned on.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: only the false branch of the condition is exercised
- confidence: sure

## Callback source mode omits action handler links for method syntax
- where: apps/draw/vite-plugin-callback-source.ts:69 (callbackSourcePlugin.transform)
- scenario: Start Draw with WEASEL_CALLBACK_SOURCE=1 and inspect the Convert segment action triggered by Shift+double-click. Its invoker.run is declared as a shorthand method in packages/path-tools/src/segmentType/convertSegments.ts. The transform skips it, so the inspector cannot link to the run handler. The separately tagged enabled callback does not supply the handler's location.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: source tagging excludes object methods
- confidence: sure

## The source index omits namespace re-exports
- where: apps/draw/vite-plugin-source-index/exportInfo.ts:49 (indexExports)
- scenario: Build the index from the current workspace. packages/ui/src/index.ts exports the motifs namespace with export * as motifs, but the index has no entry for that public symbol even though the export is discoverable at that line.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: export recognizer has no namespace re-export case
- confidence: sure

## The op schema drops the fields of an inline args object
- where: apps/draw/vite-plugin-trait-schemas/extract-ops.ts:53 (paramsOf)
- scenario: Extract the schema of createFooOp(args: { id: string }, scale = 2, then?: () => void), the signature already exercised by the trailing-parameter test in extract.test.ts. The index records scale and then but drops the required id field. The inspector renders the empty args table as “Factory takes no arguments.”
- evidence: read
- severity: low
- fix: —
- size: line
- cause: the first parameter must be a named type reference to be extracted
- confidence: sure

## Shape schemas stay stale after edits to imported pose declarations
- where: apps/draw/vite-plugin-trait-schemas/extract.ts:25 (watchedFilesFor)
- scenario: Run Draw with WEASEL_DEV_SOURCE=1, open a shape schema to cache it, and edit the documentation on FramedRect.transform in packages/geom/src/poseFrame.ts. The checker reads that declaration through insertPreviewExtent's Bounds type. Even if Vite sees the edit, the schema plugin's path filter rejects it, so reloading the tab still serves the old pose row until another watched schema file changes or the server restarts.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: the watch list tracks entry paths rather than schema dependencies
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
