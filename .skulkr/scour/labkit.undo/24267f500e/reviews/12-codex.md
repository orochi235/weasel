## The Interstellar live panel discards every edit
- where: packages/labkit/src/theme/Interstellar.stories.tsx:118 (LivePanelPreview)
- scenario: Toggle Visible or change Opacity in the Overview story. The callbacks discard the new value and the fields keep receiving their initial values, so the preview cannot demonstrate editing.
- evidence: read
- severity: low
- size: function
- cause: constant controlled values with empty change handlers
- confidence: sure

## Pruning stamps drops entries from branches that can still be reached
- where: packages/labkit/src/undo/historyStamps.ts:11 (heldIds)
- scenario: In a branching instrument history, undo a session-only guide edit and make a different edit, leaving the guide edit in the old future. Push enough edits to cross the stamp-pruning threshold while that branch remains reachable. Serialization omits the guide edit, so pruning drops its stamp. Switching back to the branch makes the edit redoable again, but stampOf now uses its whole-millisecond history timestamp. This can reorder it relative to a mark made earlier in the same millisecond.
- evidence: read
- severity: medium
- fix: packages/labkit/src/undo/historyStamps.ts, packages/history/src/historyTypes.ts, packages/history/src/history.ts
- size: design
- cause: using the persistence projection as the set of live branch entries
- confidence: sure

## A rejected history restore changes which edits count as new
- where: packages/labkit/src/undo/historyStamps.ts:68 (restoringStamps)
- scenario: Restore a saved instrument history whose newest edit is newer than another open trial's current edits, but whose op factory is no longer available. Strict restore rejects the history and the catch restores the local stamp map. The process-wide restored watermark still advances to the rejected timestamp. When the other trial's history is next attached, its existing edit can be classified as restored and fail to clear the annotation redo it would otherwise invalidate.
- evidence: read
- severity: medium
- fix: packages/labkit/src/undo/historyStamps.ts, packages/labkit/src/undo/editStamp.ts
- size: design
- cause: seeding the global restore watermark before restore succeeds
- confidence: likely

## Clean URLs ending in .html cannot address pages with two .html suffixes
- where: packages/labkit/src/vite/labRoutes.ts:46 (pageUrlFor)
- scenario: A lab lists report.html.html as a page, with no report.html beside it. LabSwitcher strips the last .html and links to /report.html. The route plugin rejects that URL based on its suffix before checking whether report.html itself exists, so the generated link does not reach the page.
- evidence: read
- severity: low
- size: line
- cause: testing the URL suffix before testing file existence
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

<!-- done: 4 findings, files read: 26 -->
