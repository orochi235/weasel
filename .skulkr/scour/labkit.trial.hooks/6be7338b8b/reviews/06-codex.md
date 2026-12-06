## Removing private mark storage keeps marks from the old backend
- where: packages/labkit/src/trial/useTrialMarks.ts:87 (useTrialMarks)
- scenario: Swap a live instrument to one using the trial record for marks after it loaded marks from private storage. `TrialRuntime` stays mounted and the record's annotation reference has not changed, so the hook continues showing the private marks and the next edit writes them into the trial record. It should load the record's marks when the storage source changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: store identity ignores storage ownership
- confidence: sure

## The missing-camera badge survives a conditional 3D view
- where: packages/labkit/src/trial/useOrbitView.tsx:70 (TrialOrbitProvider)
- scenario: An instrument with undeclared orbit renders a component calling `useOrbitView` in 3D mode and unmounts it when switched to 2D. The badge stays on because the report only sets state and the view supplies no cleanup. The badge should clear when the trial draws no 3D view.
- evidence: read
- severity: low
- fix:
- size: design
- cause: latched declaration without a lifetime
- confidence: sure

## A changed final draft value leaves the gesture eligible for the next edit
- where: packages/labkit/src/trial/useTrialWrites.ts:193 (useTrialWrites)
- scenario: Call `draftConfig('x', 2)`, `setConfig('x', 3)`, then independently call `setConfig('x', 4)` within 500 ms. The first settled write overwrites the draft with a closed gesture before the settling helper checks it. The next edit coalesces into it, so Undo skips 3. The first settled write should end the draft even when it changes the value.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: settlement checks the replacement gesture
- confidence: sure

## Two preference writes in one callback can drop the second value
- where: packages/labkit/src/trial/useTrialWrites.ts:130 (useTrialWrites)
- scenario: With the lab's built-in in-memory preferences and a shared numeric setting currently 1, call `ctx.setConfig(path, 2)` and `ctx.setConfig(path, 1)` in one event handler. The second call compares against the last committed context's 1 and returns, leaving the preference at 2. The last call should leave it at 1.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/over.ts
- size: design
- cause: no-op check uses committed preference values
- confidence: sure

## Reset leaves a size-dependent camera unplaced until a resize
- where: packages/labkit/src/trial/useViewPlacement.ts:106 (useViewPlacement)
- scenario: Pan a canvas with an `initialView(size)` and click Reset without changing the tile size. Reset writes null but the only placement path runs on a size measurement, and CanvasStack's resize callback does not rerun for that view change. The canvas shows the fallback view until a resize. Reset should fit using the known viewport immediately.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unplaced state is handled only on resize
- confidence: sure

## Resizing can discard an orbit camera's changed field of view
- where: packages/labkit/src/trial/useViewPlacement.ts:29 (sitsAt)
- scenario: A size-dependent orbit opens at its home pose, and the instrument changes only field of view via `setCamera`. A pane resize treats the camera as untouched and replaces it with a fresh home camera, losing the FOV change. The same applies to changes confined to clip planes or depth mode.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: placement equality ignores camera projection fields
- confidence: sure

## A reconfigured WebGPU canvas stays associated with its previous device
- where: packages/labkit/src/trial/watch3d.ts:147 (installGpuDepthWatch)
- scenario: Configure a canvas with device A, then unconfigure it and configure it with device B. If A later creates a depth-testing pipeline for another surface, the old association triggers the missing-camera badge on the canvas now using B even if B draws only 2D. The watch should use the current configuration.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stale canvas-to-device membership
- confidence: sure

## Reattaching the same mark storage can restore a stale load
- where: packages/labkit/src/trial/useKeptMarks.ts:25 (useKeptMarks)
- scenario: Load private marks, edit them and let them save, then remove and later restore the same storage object on the live instrument. The hook retains its old loaded payload while storage is absent and treats that payload as current upon reattachment. The runtime can remount with the pre-edit marks instead of loading what storage now holds.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cached load survives source detachment
- confidence: sure

## A synchronous annotation load failure escapes the recovery path
- where: packages/labkit/src/trial/useKeptMarks.ts:27 (useKeptMarks)
- scenario: Add a trial after startup with a Promise-returning storage loader that synchronously reads backing storage before returning its Promise. If the read throws, the error escapes the effect instead of taking the warning and empty-marks fallback used for an asynchronous rejection.
- evidence: read
- severity: low
- fix:
- size: line
- cause: only promise rejections are handled
- confidence: sure

## A floating settings button can open an empty sidebar
- where: packages/labkit/src/trial/useTrialContributions.ts:52 (useTrialContributions)
- scenario: Use the floating sidebar and hide its only section by contribution ID. The trial keeps the floating toggle because it checks the offered sections before applying hide, but its popover renders the shown sections and opens empty.
- evidence: read
- severity: low
- fix:
- size: function
- cause: toggle availability checks the unfiltered sidebar
- confidence: sure

## Reordering movable layers can move a pinned canvas layer
- where: packages/labkit/src/trial/useTrialLayers.ts:50 (useTrialLayers)
- scenario: Declare axes, bars and callouts in that canvas order and mark axes always-on, as in the guide's example. The list puts the fixed axes row last. Reorder bars and callouts and the full order from the list also moves axes from the first canvas slot to the last, putting it over the other layers. Reordering movable rows should preserve the pinned layer's canvas slot.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/TrialLayerList.tsx
- size: function
- cause: pinned sidebar order is used as full canvas order
- confidence: sure

## Removing a job capability can leave its old run writing state
- where: packages/labkit/src/trial/useTrialJob.ts:26 (useTrialJob)
- scenario: Start a job without a key and remove the job capability while its iterator awaits an item. The hook swaps to NO_JOB and hides the handle without canceling. With the key still null and the epoch unchanged, the old iterator keeps running. Subsequent items go through NO_JOB's identity fold instead of the original handler.
- evidence: read
- severity: medium
- fix: packages/labkit/src/job/useJob.ts
- size: function
- cause: disabling the capability does not invalidate the active run
- confidence: sure

## A failed saved-history restore can take down the live trial
- where: packages/labkit/src/trial/useRestoredHistory.ts:48 (useRestoredHistory)
- scenario: Open a saved trial whose current instrument deserializer accepts the current record but throws on an older state captured in an undo entry. Restoration throws from the mounted effect after marking the saved history consumed. The live trial should remain usable even when the old undo data cannot be rebuilt.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: undo decoding and strict restore errors escape the effect
- confidence: sure

## Returning a config drag to its start can erase existing redo
- where: packages/labkit/src/trial/useWriteGestures.ts:76 (useWriteGestures)
- scenario: Undo a state edit, then drag a settings slider away from its current value and back before release. The hook records the first draft immediately, retiring the preexisting redo. Its takeback later removes the now-redundant slider step but cannot recover the old redo, even though the slider gesture ends where it began.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useTrialSnapshot.ts
- size: design
- cause: provisional gesture immediately retires existing redo
- confidence: sure

## Undo followed immediately by Redo can miss the mark just undone
- where: packages/labkit/src/trial/useTrialUndo.ts:24 (useTrialUndo)
- scenario: With one undoable mark and no redo, call the chrome Undo and Redo callbacks in one handler. Undo succeeds, but Redo uses the previous render's mark availability and misses the new redo entry. The action should consult the current marks history at invocation.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialUndo.ts
- size: function
- cause: action routing uses rendered mark availability
- confidence: sure

## Files read

packages/labkit/src/trial/useKeptMarks.ts
packages/labkit/src/trial/useOrbitView.tsx
packages/labkit/src/trial/useRestoredHistory.ts
packages/labkit/src/trial/useRuntimeSections.tsx
packages/labkit/src/trial/useTrialBody.tsx
packages/labkit/src/trial/useTrialCamera.tsx
packages/labkit/src/trial/useTrialChromeContext.ts
packages/labkit/src/trial/useTrialClock.ts
packages/labkit/src/trial/useTrialConfig.ts
packages/labkit/src/trial/useTrialContributions.ts
packages/labkit/src/trial/useTrialDragDrop.tsx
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

<!-- done: 15 findings, files read: 27 -->
