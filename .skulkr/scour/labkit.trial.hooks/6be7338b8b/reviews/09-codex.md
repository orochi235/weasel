## Shared preference writes skip the instrument's config-change callback
- where: packages/labkit/src/trial/useConfigWrites.ts:139 (useConfigWrites)
- scenario: An instrument with onConfigChange updates derived state when a control changes. Point the control at a shared preference through `over` and edit it through setConfig. The shared value changes and mounted handlers can run, but the instrument callback is skipped, leaving its derived state stale.
- evidence: read
- severity: medium
- size: function
- cause: early return bypasses instrument callback
- confidence: sure

## Shared config drafts take multiple undo steps with a batched history
- where: packages/labkit/src/trial/useConfigWrites.ts:91 (useOverWrite)
- scenario: With a mounted history that commits and stamps entries when batch closes, move a shared preference slider across multiple frames. The first draft captures the history stamp inside the batch, then the batch advances it. The second draft fails the version check and opens a fresh step with a new coalesce key. Undo should step the slider drag once.
- evidence: read
- severity: medium
- size: function
- cause: gesture version captured before the history commits
- confidence: sure

## A previous preference write can mask a later external reset
- where: packages/labkit/src/trial/useOverWrites.ts:45 (useOverWrites)
- scenario: Write a shared preference from 10 to 20 through a trial, let it commit, then reset it to 10 through the app's preferences dialog. With no intervening read through this hook, its pending write still has base 10. When the trial tries to set 20 again, its read returns that stale pending 20 and the write is skipped, leaving the preference at 10.
- evidence: read
- severity: medium
- size: function
- cause: pending state uses value equality as its only acknowledgement
- confidence: sure

## Two trials writing the same preference in one event capture the same starting value
- where: packages/labkit/src/trial/useOverWrites.ts:38 (useOverWrites)
- scenario: A lab action calls setConfig on two trials over the same shared numeric preference, setting it first to 20 and then to 30 while it was 10. Before React commits, the first write is only pending in its own hook. The second trial snapshots 10, so undoing just its write goes straight to 10 instead of restoring 20.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/over.ts
- size: design
- cause: optimistic shared values are tracked separately per trial
- confidence: sure

## Returning a shared preference drag to its original value leaves an empty undo step
- where: packages/labkit/src/trial/useConfigWrites.ts:91 (useOverWrite)
- scenario: On a trial with snapshot undo, drag a shared slider from 10 to 20 and settle it back at 10 without a config-change handler. The history retains a step whose undo writes 10 over 10. The equivalent trial-local drag takes back its empty step.
- evidence: read
- severity: low
- fix: packages/labkit/src/trial/useWriteGestures.ts
- size: design
- cause: the gesture only tracks trial-record equality for snapshot entries
- confidence: sure

## A tool removed from an instrument remains selected after replacement
- where: packages/labkit/src/trial/useTrialTool.ts:28 (useTrialTool)
- scenario: Pick a tool in a trial and replace the instrument definition with one of the same name that removes that tool but has other tools and an initial tool. The trial keeps exposing the removed ID to its chrome and render context, leaving no declared active tool until the user picks one.
- evidence: read
- severity: medium
- size: function
- cause: stored tool ID is accepted without checking the current tool list
- confidence: sure

## A canvas reported in one trial cannot be detected after moving to another
- where: packages/labkit/src/trial/watch3d.ts:73 (depthFound)
- scenario: A WebGL renderer first enables depth testing in a trial with a declared orbit. Move its existing canvas to an undeclared trial and enable depth testing there again. The first lookup marked the canvas as seen even though that trial had no watcher, so the new trial never warns or shows its missing-camera mark.
- evidence: read
- severity: low
- size: function
- cause: deduplication follows the canvas across trial ownership changes
- confidence: sure

## Returning to the previous marks storage can reopen its stale preload
- where: packages/labkit/src/trial/useKeptMarks.ts:24 (useKeptMarks)
- scenario: Open storage A, edit its marks, then switch the instrument to storage B. Before B finishes loading, switch back to A. Leaving A unmounts its live marks store and flushes edits, but the parent hook still holds the original load from A. It opens those old marks without loading the newer saved copy.
- evidence: read
- severity: medium
- size: function
- cause: the loaded value survives a switch between storage owners until the next load settles
- confidence: sure

## Reset in presentation can restore the pre-reset camera on exit
- where: packages/labkit/src/trial/useViewPlacement.ts:96 (useViewPlacement)
- scenario: Pan a viewport-fitted trial, enter presentation, and reset the trial while it is presented. Reset places the new default view, but the saved tile view still holds the pre-reset pan. Leaving presentation applies that obsolete view and undoes the effect of Reset on the camera.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useTrialCamera.tsx
- size: function
- cause: the retained tile view survives a trial restart
- confidence: likely

## A new edit with the same history stamp leaves mark redo available
- where: packages/labkit/src/trial/useTrialUndo.ts:50 (isNewChange)
- scenario: An instrument implements the documented history stamp with Date.now(). In one event, it records a scene edit, undoes a mark, then records another scene edit before the clock ticks. The latest scene stamp matches the previous one, so the newer edit leaves mark redo available even though a new edit should invalidate it.
- evidence: read
- severity: low
- fix: packages/labkit/src/trial/trialHistory.ts
- size: design
- cause: top-entry timestamps double as change identities
- confidence: sure

## Files read

packages/labkit/src/trial/useConfigWrites.ts
packages/labkit/src/trial/useKeptMarks.ts
packages/labkit/src/trial/useOrbitView.tsx
packages/labkit/src/trial/useOverWrites.ts
packages/labkit/src/trial/useRestoredHistory.ts
packages/labkit/src/trial/useRuntimeSections.tsx
packages/labkit/src/trial/useStateWrites.ts
packages/labkit/src/trial/useTargetCanvas.ts
packages/labkit/src/trial/useTrialBody.tsx
packages/labkit/src/trial/useTrialCamera.tsx
packages/labkit/src/trial/useTrialChromeContext.ts
packages/labkit/src/trial/useTrialClock.ts
packages/labkit/src/trial/useTrialConfig.ts
packages/labkit/src/trial/useTrialContributions.ts
packages/labkit/src/trial/useTrialDragDrop.tsx
packages/labkit/src/trial/useTrialDrawing.ts
packages/labkit/src/trial/useTrialEdits.ts
packages/labkit/src/trial/useTrialJob.ts
packages/labkit/src/trial/useTrialLayerStack.tsx
packages/labkit/src/trial/useTrialLayers.ts
packages/labkit/src/trial/useTrialMarks.ts
packages/labkit/src/trial/useTrialOrbit.ts
packages/labkit/src/trial/useTrialPanels.ts
packages/labkit/src/trial/useTrialSnapshot.ts
packages/labkit/src/trial/useTrialTool.ts
packages/labkit/src/trial/useTrialToolSlot.ts
packages/labkit/src/trial/useTrialUndo.ts
packages/labkit/src/trial/useTrialWrites.ts
packages/labkit/src/trial/useViewPlacement.ts
packages/labkit/src/trial/useWriteGestures.ts
packages/labkit/src/trial/watch3d.ts
packages/labkit/src/trial/writeGesture.ts
<!-- done: 10 findings, files read: 32 -->
