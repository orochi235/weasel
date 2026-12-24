## A camera can snap using another camera's zoom
- where: packages/labkit/src/rulers/trialGuides.ts:98 (useTrialGuides)
- scenario: Mount two ruler-enabled cameras in one trial at different zooms and enable guides and snapping. An action in the camera whose offer is not current uses the current offer's view for its snap tolerance, so the same screen-distance drag can snap in one mounting order and miss in the other. Each camera's actions should use its own view.
- evidence: read
- severity: medium
- fix: packages/labkit/src/rulers/useTrialRulers.ts
- size: function
- cause: camera dependencies share the trial's current ruler claim
- confidence: sure

## The live theme panel discards edits
- where: packages/labkit/src/theme/Interstellar.stories.tsx:117 (LivePanelPreview)
- scenario: Change Visible or commit a new Name in the Overview story. Each controlled field receives a fixed value and a no-op change handler, so edits cannot stick in the live sample.
- evidence: read
- severity: low
- size: function
- cause: controlled inputs have no backing state
- confidence: sure

## Pruning stamps drops entries that are still reachable on live branches
- where: packages/labkit/src/undo/historyStamps.ts:11 (heldIds)
- scenario: In a branching scene, record a session-only guide or layer edit, undo it, then record a different edit to park the old future in a branch. Make enough further edits to trigger stamp pruning and return to the fork. The branch still has the live entry, but serialization had omitted it, so switching back uses its coarse millisecond timestamp. The same entry can now order differently against another history's fractional stamp.
- evidence: read
- severity: medium
- fix: packages/history/src/historyTypes.ts, packages/history/src/history.ts, packages/history/src/forks.ts
- size: design
- cause: persistence projection used as live membership
- confidence: sure

## A refused scene restore replaces the live history's ordering stamps
- where: packages/labkit/src/undo/historyStamps.ts:61 (restoringStamps)
- scenario: A scene with existing edits receives a saved history in an older recorded form. Scene.restoreHistory with best-effort recovery returns restored false and keeps the live stacks. The helper has already replaced their stamp map, so surviving entries lose their fractional order or acquire unrelated stamps for matching ids.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/sceneTrialHistory.ts
- size: function
- cause: rollback only handles thrown failures
- confidence: sure

## A failed restore still changes the cutoff for recognising new edits
- where: packages/labkit/src/undo/historyStamps.ts:68 (restoringStamps)
- scenario: Restore a saved trial history containing an unregistered op and timestamps ahead of the local clock, as can occur when moving a saved lab between machines. Strict restore throws and the map rolls back, but the global restored cutoff remains advanced. A subsequent edit in an instrument history using millisecond timestamps can be treated as restored and leave redo available in the other history.
- evidence: read
- severity: low
- fix: packages/labkit/src/undo/editStamp.ts
- size: design
- cause: global clock seeding survives rollback
- confidence: sure

## Clean page routes can return HTML to a client that explicitly refuses it
- where: packages/labkit/src/vite/labRoutes.ts:22 (isDocumentRequest)
- scenario: A GET for a clean lab route with Accept application/json, text/html;q=0 and no document destination is rewritten to the HTML page. A zero quality value excludes HTML, so the request should pass through.
- evidence: read
- severity: low
- size: function
- cause: substring matching ignores media type quality
- confidence: sure

## The backdrop example wraps a color list in an invalid extra array
- where: packages/labkit/src/theme/Interstellar.stories.tsx:93 (NebulaPreview)
- scenario: Follow the sample with colors set to an array such as ['#3b5bdb', '#7048e8']. The shown nebula={[colors]} passes a nested array, which the Lab nebula type rejects. The prop accepts the existing list directly.
- evidence: read
- severity: low
- size: line
- cause: documented example adds an array wrapper
- confidence: sure

## The theme swatches overflow a narrow preview
- where: packages/labkit/src/theme/Interstellar.stories.less:67 (.lk-theme-doc__swatch-grid)
- scenario: Open Palette in a 280px-wide preview pane. The page's 64px total horizontal padding leaves 216px for the grid, but the minimum track is 240px, so the swatch extends beyond the available content width instead of fitting a single column.
- evidence: read
- severity: low
- size: line
- cause: fixed minimum track exceeds available width
- confidence: sure

## Files read

packages/labkit/src/rulers/trialGuides.ts
packages/labkit/src/rulers/types.ts
packages/labkit/src/rulers/useTrialRulers.ts
packages/labkit/src/styles.dev.ts
packages/labkit/src/styles.less
packages/labkit/src/test-setup.ts
packages/labkit/src/testing/lab.ts
packages/labkit/src/testing/lens.ts
packages/labkit/src/testing/liveTest.ts
packages/labkit/src/testing/require.ts
packages/labkit/src/theme/Interstellar.stories.less
packages/labkit/src/theme/Interstellar.stories.tsx
packages/labkit/src/theme/base.less
packages/labkit/src/theme/index.ts
packages/labkit/src/theme/interstellar.ts
packages/labkit/src/theme/seam.less
packages/labkit/src/tools/labTool.ts
packages/labkit/src/tools/types.ts
packages/labkit/src/undo/editStamp.ts
packages/labkit/src/undo/historyStamps.ts
packages/labkit/src/undo/index.ts
packages/labkit/src/undo/stateOp.ts
packages/labkit/src/undo/useUndoKeys.ts
packages/labkit/src/vite/index.ts
packages/labkit/src/vite/labRoutes.ts
packages/labkit/src/vite/labStale.ts

<!-- done: 8 findings, files read: 26 -->
