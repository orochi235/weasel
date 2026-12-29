## The condition test can pass when the preference stays hidden after the condition becomes true
- where: apps/draw/tests-e2e/asset-editor.spec.ts:175 (a Shown if condition hides the pref in the preview until it holds)
- scenario: A preview that reevaluates conditions on schema edits but ignores changes to the controlling preference passes. The test adds the condition while Show grid is off and only checks that the hidden count increased. It never turns Show grid on and checks that Snap to grid returns.
- evidence: read
- severity: low
- fix: apps/draw/tests-e2e/asset-editor.spec.ts
- size: line
- cause: only the false branch is exercised
- confidence: sure

## Callback source links skip action invokers declared as methods
- where: apps/draw/vite-plugin-callback-source.ts:69 (callbackSourcePlugin)
- scenario: Start draw with the documented WEASEL_CALLBACK_SOURCE=1 setting and inspect Leave path edit. Its invoker declares `run(deps) { ... }` in packages/path-tools/src/pathEdit/leavePathEdit.ts. The transform skips that method, so the invoker row has no source link and the action's primary source can fall back to its enabled predicate.
- evidence: read
- severity: low
- fix: apps/draw/vite-plugin-callback-source.ts
- size: function
- cause: method syntax excluded from callback tagging
- confidence: sure

## The source index drops JSDoc whose closing delimiter shares the final text line
- where: apps/draw/vite-plugin-source-index/exportInfo.ts:9 (readJsdocAbove)
- scenario: Look up createSetPoseOp, createInsertOp, or createDeleteOp in the virtual index. Each has multi-line JSDoc ending on a line with prose followed by `*/`. The parser accepts only a standalone closing line or a complete single-line comment, so it records null for these descriptions.
- evidence: read
- severity: low
- fix: apps/draw/vite-plugin-source-index/exportInfo.ts
- size: function
- cause: exact match on closing delimiter
- confidence: sure

## Source index updates can miss workspace package edits in source mode
- where: apps/draw/vite-plugin-source-index.ts:55 (sourceIndexPlugin)
- scenario: Start draw with WEASEL_DEV_SOURCE=1 or WEASEL_CALLBACK_SOURCE=1, load the Bundle Inspector, and add an export to a package source file the browser has never requested. The virtual module indexes it from disk, but the plugin only subscribes to watcher events and never registers the package directories. The Vite root is apps/draw and workspace prebundling skips its watcher setup in source mode. The cached index therefore misses the new export until an observed edit invalidates it or the server restarts.
- evidence: read
- severity: low
- fix: apps/draw/vite-plugin-source-index.ts
- size: line
- cause: index inputs outside the watched root
- confidence: sure

## Inline operation arguments lose all their fields in the schema
- where: apps/draw/vite-plugin-trait-schemas/extract-ops.ts:53 (paramsOf)
- scenario: Run the existing createFooOp fixture in extract.test.ts, which passes `args: { id: string }`. The operation schema lists the trailing scale and then parameters, but its args list is empty, so the required id is missing. An equivalent named object type emits id.
- evidence: read
- severity: low
- fix: apps/draw/vite-plugin-trait-schemas/extract-ops.ts
- size: line
- cause: only type-reference arguments are read
- confidence: sure

## Shape schemas stay stale after edits to their imported pose type
- where: apps/draw/vite-plugin-trait-schemas/extract.ts:25 (watchedFilesFor)
- scenario: Run draw in the documented WEASEL_DEV_SOURCE=1 mode, load a shape schema, then edit the documentation or type of a field on FramedRect in packages/geom/src/poseFrame.ts. The extractor uses that imported type through extent.bounds. The watcher filter excludes poseFrame.ts, so refreshing the inspector continues to serve the old pose fields until another watched edit or restart.
- evidence: read
- severity: low
- fix: apps/draw/vite-plugin-trait-schemas/extract.ts, apps/draw/vite-plugin-trait-schemas.ts
- size: design
- cause: watched paths omit transitive type dependencies
- confidence: sure

## Local Playwright can reuse a server from another checkout
- where: apps/draw/tests-e2e/playwright.config.ts:39 (defineConfig)
- scenario: Set DRAW_E2E_PORT to a port where another checkout already serves /weasel/draw/ and run the suite locally. The webServer probe succeeds and reuseExistingServer lets the suite run against that checkout. The current checkout's code and its isolated optimizer cache never participate, so the suite can report a pass for the wrong revision.
- evidence: read
- severity: medium
- fix: apps/draw/tests-e2e/playwright.config.ts
- size: line
- cause: automatic existing-server reuse on the local-launch path
- confidence: sure

## The pane-fit test passes when the page clips an overflowing pane
- where: apps/draw/tests-e2e/asset-editor.spec.ts:142 (every pane fits the window, and the page does not scroll)
- scenario: If a layout regression moves the bottom of the Attributes pane below the viewport and the editor clips it, window.scrollY remains zero and the test passes. The spec never measures a pane's bounds, so it cannot distinguish this clipped layout from one where every pane fits.
- evidence: read
- severity: low
- fix: apps/draw/tests-e2e/asset-editor.spec.ts
- size: function
- cause: scroll position used as a proxy for pane bounds
- confidence: sure

## Callback source tagging skips workspace modules on Windows
- where: apps/draw/vite-plugin-callback-source.ts:137 (shouldTransform)
- scenario: Enable callback source links on a Windows checkout. Vite uses slash-normalized module IDs such as `C:/src/weasel/packages/editing/src/...`, whereas the include roots are created with node:path.resolve and contain backslashes. The prefix check rejects every workspace module even with the option enabled.
- evidence: read
- severity: low
- fix: apps/draw/vite-plugin-callback-source.ts
- size: line
- cause: mixed path separators in prefix comparison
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

<!-- done: 9 findings, files read: 15 -->
