## Floating sidebar toggle survives when every section is hidden
- where: packages/labkit/src/trial/useTrialContributions.ts:53 (useTrialContributions)
- scenario: Set the sidebar to float and put its only section in `hide`. The section keeps the toggle in `offered`, then disappears from `shown` while the toggle stays. The rendered settings button opens an empty dialog and should be absent.
- evidence: read
- severity: low
- fix:
- size: function
- cause: toggle eligibility checked before render filtering
- confidence: sure

## Layer list and canvas disagree on where fixed layers are stacked
- where: packages/labkit/src/trial/useTrialLayers.ts:50 (useTrialLayers)
- scenario: Declare canvas layers in the order background, grid, artwork, and flag background as always on. The list pins background last while the canvas starts in its declared order. Swapping grid and artwork in the list also moves background to the other end of the canvas stack. Reordering the movable layers should preserve the fixed layer's position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed layers pinned only in the list projection
- confidence: sure

## Reset leaves a size-dependent camera unplaced until a resize
- where: packages/labkit/src/trial/useViewPlacement.ts:106 (useViewPlacement)
- scenario: Let a stage fit a fixed-size viewport, pan it, then Reset without resizing the tile. Reset writes the null placement marker, but the hook only responds to viewport measurements or presentation transitions. The stage falls back to the default camera instead of refitting to the already measured viewport. An orbit whose initial view is a function can similarly go back to a null camera.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: null view only handled by resize callback
- confidence: sure

## Resizing overwrites an orbit camera's lens edits
- where: packages/labkit/src/trial/useViewPlacement.ts:28 (sitsAt)
- scenario: In an orbit that opens from the viewport size, call `setCamera` to change only the field of view, clip planes, or depth mode. Resize the viewport. The comparison ignores those fields, decides the view is untouched, and replaces the edited camera with a new home view. A camera the caller changed should keep its settings on resize.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: incomplete camera equality
- confidence: sure

## Consecutive writes to a shared preference can drop the final value
- where: packages/labkit/src/trial/useTrialWrites.ts:130 (useTrialWrites)
- scenario: With the committed shared preference at 10, call `setConfig` for that inherited path twice in one event, first with 20 and then with 10. The second call compares against the previously committed context and returns. The lab commits 20 when the last write asked for 10. The same early return exists in `showConfig`.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/over.ts
- size: design
- cause: shared preference no-op check reads stale context
- confidence: sure

## A renderer attached through an out-of-trial container can miss its warning
- where: packages/labkit/src/trial/watch3d.ts:20 (findTrial)
- scenario: Build a three.js renderer into a connected host outside the trial, then move the host into the trial after a frame. The first search sees a connected canvas with no trial and stops. Three announces construction once, and the canvas is already in the three.js suppression set for depth reports. The watcher should retry while it has found no trial.
- evidence: read
- severity: low
- fix:
- size: function
- cause: retries stop at connection rather than trial discovery
- confidence: sure

## Failed async WebGPU pipelines still mark a device as depth-tested
- where: packages/labkit/src/trial/watch3d.ts:168 (installGpuDepthWatch)
- scenario: A trial tries to create a depth-tested pipeline asynchronously, catches a validation rejection, and falls back to a 2D pipeline on the same device. The watcher marks the device and reports its canvases before pipeline creation succeeds, so the trial displays a missing orbit warning for the fallback. Failed creation should not count.
- evidence: read
- severity: low
- fix:
- size: function
- cause: depth classification precedes async pipeline validation
- confidence: sure

## A synchronous marks load failure escapes the trial's recovery path
- where: packages/labkit/src/trial/useKeptMarks.ts:27 (useKeptMarks)
- scenario: Add a trial whose storage loader reads and parses its stored data before returning a promise. If parsing throws synchronously, the effect throws instead of settling the trial with empty marks as it does for a rejected promise. The initial lab preload already catches both forms of failure.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: loader invoked outside rejection handling
- confidence: sure

## Removing custom annotation storage leaves its marks in the runtime
- where: packages/labkit/src/trial/useTrialMarks.ts:87 (useTrialMarks)
- scenario: Replace a running instrument with a same-name instrument that uses the trial record for annotations instead of custom storage. The runtime stays mounted, and `held.from` already equals the record's annotations from initialization. The old custom marks stay visible and the next mark edit saves them into the trial record. The runtime should load the record's marks when the source changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mark store tracks document identity without storage origin
- confidence: sure

## Removing an instrument job can leave its run active
- where: packages/labkit/src/trial/useTrialJob.ts:26 (useTrialJob)
- scenario: Start a job with no key that waits for the abort signal, then replace the live instrument definition with one that has no job. The hook substitutes its inert capability and drops the handle, but the auto/key effect has no reason to cancel the existing run. It keeps its resources and the user loses the Cancel control.
- evidence: read
- severity: medium
- fix: packages/labkit/src/job/useJob.ts
- size: function
- cause: capability removal changes the handle without ending the run
- confidence: sure

## A draft's changed final value keeps its undo gesture open to later writes
- where: packages/labkit/src/trial/useTrialWrites.ts:192 (useTrialWrites)
- scenario: Start at 0, call `draftConfig` with 10, settle with `setConfig` at 11, then make a separate `setConfig` edit to 12 within 500 ms. The changed settling write replaces the gesture with one whose `open` is already false, so `settledGesture` leaves it in place and the separate edit merges into it. Undo should return to 11 first. Settling with the last draft value instead already closes the gesture.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useWriteGestures.ts, packages/labkit/src/trial/writeGesture.ts
- size: function
- cause: settling checks the gesture after overwriting its draft flag
- confidence: sure

## Programmatic zoom changes a trial with no camera
- where: packages/labkit/src/trial/useTrialCamera.tsx:177 (useTrialCamera)
- scenario: Render an instrument that declares no camera and call `ctx.trial.setZoom(2)`. Its record still holds the default 2D view returned by `homeView`, so the fallback writes zoom 2 and the next render reports 2. The render context contract promises an inert setter and a reading of 1 when no camera exists.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useTrialChromeContext.ts
- size: function
- cause: zoom falls back on record shape without checking camera capability
- confidence: sure

## Same-millisecond instrument edits can leave annotation redo available
- where: packages/labkit/src/trial/useTrialUndo.ts:59 (useCrossRedo)
- scenario: Add a mark, undo it, then commit an instrument-history edit within the same millisecond using a history whose stamps use `Date.now()`. The instrument edit's stamp is equal to or below the previous mark's high-water stamp, so the old mark stays redoable even though a new edit should invalidate it. The public history source allows millisecond stamps.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialHistory.ts
- size: design
- cause: timestamp ordering used as the sole test for a new edit
- confidence: sure

## The missing-camera badge stays on after a declared 3D view unmounts
- where: packages/labkit/src/trial/useOrbitView.tsx:70 (TrialOrbitProvider)
- scenario: Toggle a child using `useOrbitView` on, then off, in an instrument with no orbit declaration. The title bar keeps saying the trial draws a 3D view when it is back to its 2D content. The child's declaration has no cleanup and the provider only sets, never clears, the active diagnostic.
- evidence: read
- severity: low
- fix:
- size: design
- cause: declaration tracked without lifetime
- confidence: sure

## Reconfiguring a WebGPU canvas leaves its old device eligible to report it
- where: packages/labkit/src/trial/watch3d.ts:148 (installGpuDepthWatch)
- scenario: Configure a canvas with device A, then reconfigure it with device B for 2D rendering. Later, A creates a depth pipeline for a different canvas. The watcher still treats the first canvas as configured with A and reports WebGPU depth testing to its trial. The association should follow the current configuration.
- evidence: read
- severity: low
- fix:
- size: function
- cause: per-device canvas membership never removed on reconfiguration
- confidence: sure

## A removed instrument tool can stay selected
- where: packages/labkit/src/trial/useTrialTool.ts:28 (useTrialTool)
- scenario: Select a tool, then replace the running instrument definition with the same name and a tool list that omits it but declares a valid initial tool. The trial keeps returning the removed ID, so no remaining palette item is active and render code receives an unusable selection. The slot should resolve to an available tool.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stored tool ID takes precedence without membership validation
- confidence: sure

## A round-trip config gesture consumes older undo history
- where: packages/labkit/src/trial/useWriteGestures.ts:75 (useWriteGestures)
- scenario: Use a trial with `maxDepth: 1`, make one undoable edit, then drag a setting away from its starting value and back in the same gesture. Recording the first draft evicts the existing edit. Returning to the start undoes and drops the draft's entry but cannot recover the evicted edit, leaving Undo empty after a gesture that changed nothing.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useTrialSnapshot.ts
- size: design
- cause: provisional gesture entry immediately enforces the history limit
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

<!-- done: 17 findings, files read: 27 -->
