## A synchronous marks-storage failure escapes the load error handler
- where: packages/labkit/src/trial/useKeptMarks.ts:27 (useKeptMarks)
- scenario: A trial added after preload uses a promise-returning load callback that opens storage before returning its promise. If opening storage throws synchronously, the effect throws and never marks the trial ready. A rejected promise from the same callback instead logs and opens the trial with empty marks.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: rejection handler installed after invoking the loader
- confidence: sure

## Hiding all sidebar sections leaves a settings button that opens an empty dialog
- where: packages/labkit/src/trial/useTrialContributions.ts:52 (useTrialContributions)
- scenario: A trial uses a floating sidebar and hides its only sidebar contribution. The settings toggle survives because the sidebar check uses the list before hide is applied. TrialChrome passes zero sections to the dialog, so the toggle should disappear while the hidden contribution remains available for its key binding.
- evidence: read
- severity: low
- fix:
- size: function
- cause: toggle visibility derived from offered contributions
- confidence: sure

## Removing custom annotation storage retains its marks in the trial's record-backed store
- where: packages/labkit/src/trial/useTrialMarks.ts:87 (useTrialMarks)
- scenario: A live instrument is replaced with a version that still supports annotations but no longer declares custom storage. The runtime stays mounted and the record's annotations still equal held.from. The hook keeps the custom store's marks and history and writes them into the trial's record on the next mark edit instead of opening the record's marks.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the held store tracks record data but omits the storage owner
- confidence: sure

## Removing a job capability leaves the old run writing into the trial
- where: packages/labkit/src/trial/useTrialJob.ts:27 (useTrialJob)
- scenario: Replace a live instrument while its job is running, removing a job that had no key. The hook substitutes NO_JOB without canceling. The key remains null and the run token stays live, so a subsequent item from the old iterator runs the placeholder reducer against the trial and the old job keeps consuming resources.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: capability replacement does not invalidate the run
- confidence: sure

## Releasing a config draft at a new value leaves its undo gesture open to the next edit
- where: packages/labkit/src/trial/useTrialWrites.ts:193 (useTrialWrites)
- scenario: Draft a slider from 0 to 5, settle at 6, then begin a second drag within 500 ms. The settling write records an open:false gesture before settledGesture checks open, so the second drag joins the first undo step. Undo skips the settled value of 6.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useWriteGestures.ts, packages/labkit/src/trial/writeGesture.ts
- size: function
- cause: settlement tests the gesture after its open flag is overwritten
- confidence: sure

## Undoing the first edit to an inherited setting restores undefined instead of its effective default
- where: packages/labkit/src/trial/useTrialWrites.ts:129 (useTrialWrites)
- scenario: A lab has no stored value for an inherited numeric setting with default 10. Edit it to 20 and undo. The op captured the raw missing value and writes undefined through LabOver.set. An app-owned LabOver writer that accepts the setting's numeric values receives undefined instead of a valid value or a request to remove the override.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/over.ts
- size: function
- cause: undo snapshots raw storage without a representation for clearing an override
- confidence: likely

## Same-turn inherited setting writes can silently drop the last value
- where: packages/labkit/src/trial/useTrialWrites.ts:130 (useTrialWrites)
- scenario: With a committed inherited setting of 10, an instrument calls setConfig for 20 and then 10 in one event. The lab's default over store queues the first write in React state. The second compares against the last committed value of 10 and returns, so the setting ends at 20.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/over.ts
- size: function
- cause: equality test uses a render snapshot of shared values
- confidence: sure

## A layer reorder can move an unrelated always-on layer in the canvas
- where: packages/labkit/src/trial/useTrialLayers.ts:76 (useTrialLayers)
- scenario: Declare canvas and list layers in order HUD, A, B, with HUD always on and drawing a translucent wash. The initial canvas draws HUD first but the list pins HUD last. Swapping A and B submits B, A, HUD and moves the wash over both layers, even though the fixed layer was never dragged.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/TrialLayerList.tsx
- size: function
- cause: display pinning feeds back into canvas draw order
- confidence: sure

## Reset leaves a size-dependent camera unplaced at an unchanged viewport size
- where: packages/labkit/src/trial/useViewPlacement.ts:106 (useViewPlacement)
- scenario: Fit a stage to its measured viewport, pan it, and press Reset without resizing the trial. Reset writes the null placement marker. The Stage observer only reports changes in its measured element, so the placement handler is never called again and the stage shows DEFAULT_VIEW instead of the fitted home. A size-dependent orbit likewise falls back to its stand-in and exposes a null camera until another measurement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: placement of a reset view depends entirely on a viewport notification
- confidence: sure

## Resizing a fitted orbit discards a lens-only camera edit
- where: packages/labkit/src/trial/useViewPlacement.ts:30 (sitsAt)
- scenario: An orbit uses a size-dependent initial view, and its instrument changes only fov through setCamera. Resizing still classifies the camera as sitting at its original fit and re-applies the instrument's initial lens, losing the instrument's edit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: camera equality omits lens and depth fields
- confidence: sure

## A depth-tested pipeline flags unrelated WebGPU canvases on the same device
- where: packages/labkit/src/trial/watch3d.ts:169 (installGpuDepthWatch)
- scenario: A shared GPUDevice renders a depth-tested 3D preview in one trial and a depth-free 2D visualization in another. Creating the preview pipeline marks every canvas configured with the device, including the 2D trial's canvas. The 2D trial gets a missing-camera warning and badge without ever using a depth-tested pipeline.
- evidence: read
- severity: low
- fix:
- size: design
- cause: pipeline creation is attributed to every canvas on its device
- confidence: sure

## WebGPU reconfiguration leaves a canvas associated with its former device
- where: packages/labkit/src/trial/watch3d.ts:142 (installGpuDepthWatch)
- scenario: Configure a 2D canvas on device A, then reconfigure it on device B before A creates any depth pipeline. When another view subsequently creates such a pipeline on A, the audit still finds the first canvas in A's set and flags its trial.
- evidence: read
- severity: low
- fix:
- size: function
- cause: configure only adds device associations
- confidence: sure

## A renderer can trigger the missing-camera badge in a separate lab
- where: packages/labkit/src/trial/watch3d.ts:27 (findTrial)
- scenario: Mount two labs with the same trial ID and undeclared orbit capabilities. When one draws a depth-tested view, the global emitter dispatches by trial ID alone and both providers mark their title bars as drawing 3D.
- evidence: read
- severity: low
- fix: packages/labkit/src/trial/useOrbitView.tsx, packages/labkit/src/trial/TrialChrome.tsx
- size: design
- cause: DOM discovery and subscriptions use an identifier local to each lab
- confidence: sure

## The missing-camera badge survives removal of the only 3D view
- where: packages/labkit/src/trial/useOrbitView.tsx:70 (TrialOrbitProvider)
- scenario: An instrument conditionally mounts a component calling useOrbitView. Turn the component off after the missing-camera badge appears. The declaration has no cleanup and missing only transitions from null to a string, so the trial still reports that it draws 3D.
- evidence: read
- severity: low
- fix:
- size: design
- cause: camera diagnostics latch the first report without tracking view lifetime
- confidence: sure

## A trial without a camera exposes working zoom controls over unused view data
- where: packages/labkit/src/trial/useTrialCamera.tsx:172 (useTrialCamera)
- scenario: A DOM-only instrument opens with the default 2D-shaped view supplied by homeView. Calling RenderContext.trial.setZoom(2) writes the record and the next render reports 2 even though the instrument declares no camera. The contract says this method writes nothing and zoom reads 1 when there is no camera. The chrome's 2D fallback similarly offers an inert-in-practice zoom control.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useTrialChromeContext.ts
- size: function
- cause: fallback branches infer camera presence from view shape
- confidence: sure

## A config draft can miss its first undo snapshot after Reset
- where: packages/labkit/src/trial/useTrialSnapshot.ts:67 (useTrialSnapshot)
- scenario: Mount an instrument history that implements record and clear but omits its optional stamp methods. Start a config draft, reset the trial, and start drafting the same path again. Reset clears the own history but leaves the open write gesture. Its version string is unchanged with no marks or trial snapshot history, so the first post-reset draft continues the discarded gesture and skips recording.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useTrialWrites.ts, packages/labkit/src/trial/useWriteGestures.ts
- size: function
- cause: gesture identity is not fenced by the trial restart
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
<!-- done: 16 findings, files read: 27 -->
