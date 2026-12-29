## The delete test never checks for surviving rectangles outside their original sample points
- where: apps/draw/tests-e2e/delete-undo-zorder.spec.ts:146 (multi-delete + undo preserves paint order)
- scenario: A broken Delete moves the selected rectangles away from their original bands or changes their fills, and Undo puts them back. All 24 color comparisons return false after Delete and the final image matches, so the test passes while the rectangles were never removed. Check the scene contents or compare the full drawing area with the expected empty rendering after Delete.
- evidence: read
- severity: low
- fix: apps/draw/tests-e2e/delete-undo-zorder.spec.ts
- size: function
- cause: absence inferred from fixed color samples
- confidence: sure

## An asset preview can pass using text outside the actual rendered asset
- where: apps/draw/tests-e2e/asset-editor.spec.ts:115 (opening an asset draws its structure and preview)
- scenario: If Arrange's preview stops opening its menu by default, the Arrange button still renders inside the stage. It supplies visible text and a positive bounding box, and the diagnostic for an empty menu stays absent because the resolver still has rows. The test passes without demonstrating that any menu item was drawn.
- evidence: read
- severity: low
- fix: apps/draw/tests-e2e/asset-editor.spec.ts
- size: function
- cause: stage chrome used as the render assertion
- confidence: likely

## The Add pref test accepts focus landing on an unrelated control
- where: apps/draw/tests-e2e/asset-editor.spec.ts:60 (Add pref asks for a name, a key and a kind, and lands the pref after the selection)
- scenario: After adding Grid color, focus can fall on the toolbar or another input and the test still passes because any active element other than body suffices. This misses a regression where a keyboard user loses their place in Structure despite the new pref being selected.
- evidence: read
- severity: low
- fix: apps/draw/tests-e2e/asset-editor.spec.ts
- size: line
- cause: focus assertion ignores its destination
- confidence: sure

## The local E2E suite can run against a different checkout
- where: apps/draw/tests-e2e/playwright.config.ts:39 (Playwright webServer configuration)
- scenario: A developer supplies DRAW_E2E_PORT for a local run while another checkout already serves Draw on that port. The availability URL matches, so Playwright reuses the foreign server and tests the other checkout. DRAW_E2E_URL already provides explicit opt-in to a running server.
- evidence: read
- severity: medium
- fix: apps/draw/tests-e2e/playwright.config.ts
- size: line
- cause: server reuse based only on URL availability
- confidence: sure

## Callback source links omit the Area Select action's start handler
- where: apps/draw/vite-plugin-callback-source.ts:69 (callbackSourcePlugin)
- scenario: Start Draw with WEASEL_CALLBACK_SOURCE=1 and inspect Area Select. Its invoker declares start with method syntax in packages/editing/src/actions/select/areaSelect.ts. The plugin skips the method, so collectActionCallbacks has no source link for invoker.start. Writing the same handler as an arrow-valued property would produce a link.
- evidence: read
- severity: low
- fix: apps/draw/vite-plugin-callback-source.ts
- size: function
- cause: method-valued callbacks excluded from instrumentation
- confidence: sure

## The source index can stay stale for package files outside Vite's watched graph
- where: apps/draw/vite-plugin-source-index.ts:68 (sourceIndexPlugin)
- scenario: In the documented WEASEL_CALLBACK_SOURCE=1 development mode, the workspace prebundle plugin does not add its bundled directories to the watcher. Edit an indexed, unserved package source such as a package absent from the Draw module graph after the index has been loaded. The index scans the package but does not register its directory with the watcher, so refresh never clears the cached index for that edit.
- evidence: read
- severity: low
- fix: apps/draw/vite-plugin-source-index.ts
- size: line
- cause: indexed directories are filtered but never subscribed
- confidence: likely

## An inline op args object loses every field in the inspector
- where: apps/draw/vite-plugin-trait-schemas/extract-ops.ts:53 (paramsOf)
- scenario: The existing createFooOp fixture in extract.test.ts declares args as { id: string } alongside trailing scale and then parameters. The extractor lists those trailing parameters but returns an empty params array for the valid inline type, hiding the required id. Naming the same object type makes id appear.
- evidence: read
- severity: low
- fix: apps/draw/vite-plugin-trait-schemas/extract-ops.ts
- size: line
- cause: first parameter must be a type reference
- confidence: sure

## Shape pose changes made in FramedRect can leave the inspector stale
- where: apps/draw/vite-plugin-trait-schemas/extract.ts:25 (watchedFilesFor)
- scenario: Run Draw with WEASEL_CALLBACK_SOURCE=1, open the shape catalog, and edit the doc for the rotation property of FramedRect in packages/geom/src/poseFrame.ts. extractShapes reads the checker-resolved type of extent.bounds and would include that doc on a fresh extraction. The watcher filter excludes that declaration, so the cached pose rows remain stale even after refreshing the tab.
- evidence: read
- severity: low
- fix: apps/draw/vite-plugin-trait-schemas/extract.ts, apps/draw/vite-plugin-trait-schemas.ts
- size: design
- cause: invalidation tracks entry paths instead of extracted type dependencies
- confidence: likely

## The Select tool loses its multiline JSDoc in the source index
- where: apps/draw/vite-plugin-source-index/exportInfo.ts:8 (readJsdocAbove)
- scenario: Open the Select tool's source details. useSelectTool in packages/editing/src/tools/select/useSelectTool.ts has a two-line JSDoc whose last line ends with both prose and the closing delimiter. The multiline branch requires a delimiter on its own line and the single-line branch requires the opening delimiter on that same line, so the entry carries null for its existing JSDoc.
- evidence: read
- severity: low
- fix: apps/draw/vite-plugin-source-index/exportInfo.ts
- size: function
- cause: multiline comment requires a standalone closing delimiter
- confidence: sure

## Saving an op test sends a full reload to Draw clients
- where: apps/draw/vite-plugin-trait-schemas.ts:44 (traitSchemasPlugin refresh)
- scenario: With Draw open in source mode, edit packages/core/src/core/ops/reorder/reorderOps.pbt.test.ts. OPS_READS watches the ops directory recursively, so the plugin sends a full reload to the Draw tab even when the virtual schemas have never been loaded and the edit changes no schema. An ongoing canvas interaction or asset-editor draft is interrupted.
- evidence: read
- severity: medium
- fix: apps/draw/vite-plugin-trait-schemas.ts, apps/draw/vite-plugin-trait-schemas/extract.ts
- size: function
- cause: blanket reload for all files in a watched directory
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

<!-- done: 10 findings, files read: 15 -->
