## Multi-line op documentation disappears when the closing delimiter shares a line with prose
- where: apps/draw/vite-plugin-source-index/exportInfo.ts:9 (readJsdocAbove)
- scenario: Open the Bundle Inspector's Delete op factory. The JSDoc above createDeleteOp in packages/core/src/core/ops/delete.ts ends with “and undoes to nothing. With `roots`, it removes those instead of `node`. */”. The index recognizes a standalone closing delimiter or a whole one-line comment, so the source link appears without the factory documentation. The same happens for createSetSelectionOp.
- evidence: read
- severity: low
- fix: apps/draw/vite-plugin-source-index/exportInfo.ts
- size: function
- cause: Closing delimiter must occupy its own line
- confidence: sure

## Package source edits can leave the inspector's source index stale in source mode
- where: apps/draw/vite-plugin-source-index.ts:56 (sourceIndexPlugin)
- scenario: Run Draw with WEASEL_CALLBACK_SOURCE=1, which disables prebundling and its package-directory watcher. Load the documented virtual:weasel-source-index module, then add a line above diagramScene in packages/diagram/src/fromData.ts while that package is unserved. The index reads the file even though Draw has never requested it. Because the directory is outside the Vite root and the index never registers it with the watcher, a later read of the virtual module still includes the old line.
- evidence: read
- severity: medium
- fix: apps/draw/vite-plugin-source-index.ts
- size: line
- cause: Indexed directories are never registered with the watcher
- confidence: likely

## The asset editor condition test never checks that a satisfied condition shows the pref
- where: apps/draw/tests-e2e/asset-editor.spec.ts:175 (a Shown if condition hides the pref in the preview until it holds)
- scenario: Add the “Show grid is on” condition to Snap to grid while Show grid is off. If preview evaluation always marks a conditional pref hidden, the test passes because it only counts one more Hidden marker in that state. The preview must also show Snap to grid once Show grid is turned on, which this test never exercises.
- evidence: read
- severity: low
- fix: apps/draw/tests-e2e/asset-editor.spec.ts
- size: function
- cause: Assertion covers only the false condition state
- confidence: sure

## The Add pref focus assertion accepts focus outside the edited structure
- where: apps/draw/tests-e2e/asset-editor.spec.ts:60 (Add pref asks for a name, a key and a kind, and lands the pref after the selection)
- scenario: After adding Grid color, a focus restoration regression could send the keyboard to Filter structure or the asset list. The new row can still be selected and the active element is still different from body, so the test passes even though the keyboard is no longer at the intended editing location.
- evidence: read
- severity: low
- fix: apps/draw/tests-e2e/asset-editor.spec.ts
- size: line
- cause: Focus assertion only rejects document.body
- confidence: sure

## The delete and undo regression test can pass without deleting any nodes
- where: apps/draw/tests-e2e/delete-undo-zorder.spec.ts:148 (multi-delete + undo preserves paint order)
- scenario: If Delete incorrectly hides the selected rectangles and Undo unhides them, the screenshot after Delete has zero visible bands and the final screenshot matches the original. All assertions pass even though no node was removed and undo never exercised restoring deleted nodes to their paint order. A scene or layer-tree assertion after Delete would distinguish removal from hiding.
- evidence: read
- severity: low
- fix: apps/draw/tests-e2e/delete-undo-zorder.spec.ts
- size: function
- cause: Raster-only deletion oracle
- confidence: sure

## Shape schema hot reload misses edits to imported pose types
- where: apps/draw/vite-plugin-trait-schemas/extract.ts:25 (watchedFilesFor)
- scenario: With WEASEL_CALLBACK_SOURCE=1 or WEASEL_DEV_SOURCE=1, open a shape schema in the Bundle Inspector and edit the FramedRect field documentation in packages/geom/src/poseFrame.ts. The shape extractor follows extent.bounds through Bounds to FramedRect and reads its property documentation. Even if Vite emits a change event for the file, the schema plugin filters it out, so reopening the inspector or reloading the tab still serves the cached schema until a watched file changes or Vite restarts.
- evidence: read
- severity: low
- fix: apps/draw/vite-plugin-trait-schemas/extract.ts, apps/draw/vite-plugin-trait-schemas.ts
- size: design
- cause: Watch roots omit transitive schema inputs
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

<!-- done: 6 findings, files read: 15 -->
