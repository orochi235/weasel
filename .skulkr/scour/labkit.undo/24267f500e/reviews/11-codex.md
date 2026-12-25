## A rejected history restore changes the undo ordering watermark
- where: packages/labkit/src/undo/historyStamps.ts:68 (restoringStamps)
- scenario: A saved snapshot with recent timestamps fails history restore, for example because its serialized entry IDs violate the restore shape. The old stamp map comes back but the global restored timestamp stays advanced. Another mounted trial using a whole-millisecond History timestamp can then classify a real edit at or below that watermark as restored and leave annotation redo available. A rejected restore should leave ordering metadata as it was.
- evidence: read
- severity: medium
- fix: packages/labkit/src/undo/editStamp.ts
- size: function
- cause: rollback covers the map only
- confidence: sure

## The Interstellar story renders the active Forge theme
- where: packages/labkit/src/theme/Interstellar.stories.tsx:146 (Overview)
- scenario: Open Overview or Palette with Forge's default Weasel theme. The swatches, token values and backdrop come from the surrounding theme, so the page titled Interstellar shows Weasel's values and can omit the cosmic backdrop. Both stories should supply the theme they document.
- evidence: read
- severity: medium
- size: function
- cause: no story theme provider
- confidence: sure

## Live panel sample discards edits
- where: packages/labkit/src/theme/Interstellar.stories.tsx:117 (LivePanelPreview)
- scenario: Click Visible or drag Opacity. The controlled values remain true and 0.65 because the callbacks discard all changes. The live sample should reflect what the user selects.
- evidence: read
- severity: low
- size: function
- cause: constant values with no-op callbacks
- confidence: sure

## Clean page paths beginning with two dots never rewrite
- where: packages/labkit/src/vite/labRoutes.ts:48 (pageUrlFor)
- scenario: A lab links to a page named '..draft.html' at '/..draft'. The normalized path is an ordinary filename but is rejected as if it traversed to a parent, so the plugin never serves the matching HTML. Only a parent path segment should trigger that check.
- evidence: read
- severity: low
- size: line
- cause: traversal check tests a string prefix
- confidence: sure

## A late rejected step can resume a timed-out test
- where: packages/labkit/src/testing/liveTest.ts:42 (live)
- scenario: A test awaits a wrapped asynchronous step inside try/catch, and the step rejects after the attempt timed out. The rejection branch forwards the original failure without checking the attempt's lifetime, so a catch that handles that failure can continue as if the attempt were still active. Both settlement paths should enforce the lifetime.
- evidence: read
- severity: low
- size: line
- cause: lifetime check only on fulfillment
- confidence: sure

## Stamp pruning forgets live branch entries omitted from persistence
- where: packages/labkit/src/undo/historyStamps.ts:14 (heldIds)
- scenario: In a branching history, undo a run containing a session-only guide edit or an unnamed state step, then record a different future. After enough pushes trigger stamp pruning, switch to the retained branch and redo the omitted step. The branch still holds it but serialize omits it or truncates at it, so stampOf falls back to the whole-millisecond timestamp. Steps that were distinct within a millisecond can then tie against annotation edits and step in the wrong order.
- evidence: read
- severity: medium
- fix: packages/history/src/historyTypes.ts, packages/history/src/history.ts
- size: design
- cause: persistence projection used as live entry inventory
- confidence: sure

## Best-effort restore rejection leaves the incoming stamps installed
- where: packages/labkit/src/undo/historyStamps.ts:70 (restoringStamps)
- scenario: Restore a scene history in best-effort mode while it still has live entries, with a snapshot from an incompatible recorded form. The scene returns restored:false and keeps its stacks, but its adapter passes that result through a void callback and the wrapper keeps the incoming stamp map. If old and incoming entries share IDs, undo ordering reads stamps belonging to another history. A rejected restore should preserve the old map.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/sceneTrialHistory.ts, packages/labkit/src/trial/trialHistoryOf.ts
- size: function
- cause: restore success inferred from absence of an exception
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

<!-- done: 7 findings, files read: 26 -->
