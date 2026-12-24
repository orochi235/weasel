## A rejected step can resume a test after it has ended
- where: packages/labkit/src/testing/liveTest.ts:43 (live)
- scenario: A wrapped browser wait rejects after Vitest times out, and the test catches that error to attempt recovery. The wrapper forwards the original rejection, so the recovery path sees an ordinary step failure instead of the explicit ended-test error that the wrapper gives a late fulfillment.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ended check only in fulfillment branch
- confidence: sure

## The Interstellar live panel discards every edit
- where: packages/labkit/src/theme/Interstellar.stories.tsx:117 (LivePanelPreview)
- scenario: Drag Opacity from 0.65 or toggle Visible in the Live panel. Each controlled field gets a fixed value and a no-op change handler, so the example never retains the new value.
- evidence: read
- severity: low
- fix:
- size: function
- cause: constant controlled values
- confidence: sure

## Stamp pruning forgets entries in live branches that cannot be saved
- where: packages/labkit/src/undo/historyStamps.ts:14 (heldIds)
- scenario: Fork a branching scene history after undoing a trial guide edit or another session-only step. Once enough subsequent edits trigger pruning, serialization omits the session-only entry and its fractional stamp is removed. Switching to the old branch can still redo the entry, but it now compares against annotation edits using its whole-millisecond fallback, which can reverse same-millisecond ordering.
- evidence: read
- severity: medium
- fix: packages/history/src/historyTypes.ts, packages/history/src/history.ts
- size: design
- cause: persisted branches used as live branch inventory
- confidence: sure

## A failed restore still advances the restored-edit watermark
- where: packages/labkit/src/undo/historyStamps.ts:68 (restoringStamps)
- scenario: Import a history saved on another machine whose clock is ahead and whose restore throws, then edit a trial backed by an instrument history that stamps with Date.now(). The stamp map rolls back, but the global restored watermark stays ahead of that instrument's clock. useCrossRedo treats its new edits as restored ones and can leave annotation redo available after a new instrument edit.
- evidence: read
- severity: medium
- fix: packages/labkit/src/undo/editStamp.ts
- size: design
- cause: restore seeds global watermark before success
- confidence: sure

## Clean routes reject page names that start with two dots
- where: packages/labkit/src/vite/labRoutes.ts:48 (pageUrlFor)
- scenario: A lab with a page named ..draft.html navigates to its clean URL /..draft. The normalized path still names a file inside the site, but the route rejects it as though the first component were a parent-directory segment.
- evidence: read
- severity: low
- fix:
- size: line
- cause: prefix check in place of segment check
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

<!-- done: 5 findings, files read: 26 -->
