## Pruning stamps can lose the ordering of a live undo branch
- where: packages/labkit/src/undo/historyStamps.ts:14 (heldIds)
- scenario: Keep an alternate scene future containing a session-only guide edit or an unnamed state step, then record enough edits to reach the pruning threshold. History serialization omits session-only entries and can truncate at unnamed ops. The still-live branch loses stamps and, after switching back, its edits fall back to whole-millisecond timestamps. An annotation made earlier in the same millisecond can then be undone ahead of a later scene edit.
- evidence: read
- severity: medium
- fix: packages/history/src/historyTypes.ts, packages/history/src/history.ts
- size: design
- cause: persistence projection used as live branch inventory
- confidence: sure

## A failed history restore still advances the global restored timestamp
- where: packages/labkit/src/undo/historyStamps.ts:68 (restoringStamps)
- scenario: Restore a history with a newer stamp while a rebuild throws. The stamp map rolls back but restoredEditStamp still reports the failed restore's stamp. When useCrossRedo first observes an existing local edit at or below that stamp, it treats that edit as restored and can leave the other history's redo available.
- evidence: read
- severity: medium
- fix: packages/labkit/src/undo/editStamp.ts
- size: function
- cause: global clock mutation outside restore rollback
- confidence: likely

## The Interstellar live panel discards edits
- where: packages/labkit/src/theme/Interstellar.stories.tsx:127 (LivePanelPreview)
- scenario: Drag Opacity, edit Name, or toggle Visible in the live preview. Every handler discards the incoming value and the controlled fields keep their original values instead of reflecting the interaction.
- evidence: read
- severity: low
- fix:
- size: function
- cause: constant controlled values with empty change handlers
- confidence: sure

## Clean routing rejects valid pages beginning with two dots
- where: packages/labkit/src/vite/labRoutes.ts:48 (pageUrlFor)
- scenario: Give a lab a page named `..report.html` and navigate to its extensionless switcher URL `/..report`. The router rejects the path before checking its HTML file even though the basename stays inside the site directory.
- evidence: read
- severity: low
- fix:
- size: line
- cause: parent traversal check matches filename prefixes
- confidence: sure

## A late rejected live step resumes the expired test’s error handler
- where: packages/labkit/src/testing/liveTest.ts:43 (live)
- scenario: Await a wrapped async step in a try/catch that performs cleanup or recovery. If the attempt times out before the step rejects, its fulfillment path would check the expired attempt, but its rejection path propagates the original error. An error-specific handler can still run recovery for the expired attempt during the retry, even though the wrapper promises to reject resumption once the attempt ends.
- evidence: read
- severity: low
- fix:
- size: line
- cause: liveness check missing from rejection path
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
