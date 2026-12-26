## Switching zoom axes can leave the lab showing the previous axis's percentage
- where: packages/labkit/src/scene/useSceneCamera.ts:32 (useSceneCamera)
- scenario: With an anisotropic view at x=1 and y=2, change the canvas's supported zoom axis option from x to y while keeping the same limits. The published camera and view stay the same, and useRangeChanges only compares min and max, so LabZoom's external-store subscription gets no update even though zoomOf now reads 200% in place of 100%. The percentage and enabled controls should update when the axis changes.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: zoom axis excluded from camera change notifications
- confidence: sure

## A mark edit leaves stale scene redo available in a suspended journal
- where: packages/labkit/src/scene/sceneTrialHistory.ts:96 (sceneTrialHistory)
- scenario: Open a journal, make a scene edit, undo it, and suspend the journal. Record an annotation mark while it is suspended, then resume it. The trial asks the scene source to drop redo on the mark edit, but the source skips inactive journals, so the edit can still be redone over the newer mark. Redo invalidation should include journals that can resume.
- evidence: read
- severity: medium
- fix: packages/history/src/journal.ts
- size: function
- cause: suspended journals skipped during redo invalidation
- confidence: sure

## The scene story opens with an invisible rectangle
- where: packages/labkit/src/scene/TrialSceneCanvas.stories.tsx:20 (create)
- scenario: Open the default TrialSceneCanvas story. Its only mark has a rectangular pose but no fill or stroke, so the core rect fallback emits geometry with no paint. The demo opens on an apparently empty canvas instead of showing the rectangle the visitor can edit and undo.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: seed mark has no paint
- confidence: sure

## Turning on trial rulers can overwrite a layer supplied by an included preset
- where: packages/labkit/src/scene/useSceneRulers.tsx:30 (guidesName)
- scenario: Pass a FeaturePreset bundle whose includes contain a custom layer under lk-guides, then enable rulers. Core expands includes and installs the layer, but guidesName checks only the top-level presets and the wrapper adds an explicit lk-guides layer. Core gives the explicit layer precedence, so the preset's layer disappears instead of the guide layer getting a different name. The same omission lets a snap source from an included preset collide with the guides' source id.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: collision check omits included presets
- confidence: sure

## Reset reads a path default that the canvas never opened
- where: packages/labkit/src/scene/TrialSceneCanvas.tsx:72 (TrialSceneCanvasInner)
- scenario: Mount with defaultPathEdit for path A, then rerender the same canvas with a default for path B while both paths exist. SceneCanvas documents and implements the default as read once, so the canvas opened A. Reset nevertheless opens B through the latest-prop ref. The reset should reopen A with its opening anchors.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: reset reads the latest value of a mount-only default
- confidence: sure

## An undo-only restore bypasses the journal wait
- where: packages/labkit/src/scene/sceneArrivals.ts:105 (createSceneArrivals.restore)
- scenario: Start from a trial with scene:null and receive another tab's saved history for a settings-only edit while a scene journal is open. The state remains null, so useTrialScene does not enqueue an arrival. restore runs immediately and the history engine refuses restores under an active journal. The trial's restore error handler clears the scene history, and the saved step is never retried when the journal closes.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/sceneTrialHistory.ts
- size: function
- cause: restore waits only when the document changes
- confidence: sure

## Leaving a journal can erase mark redo without making an edit
- where: packages/labkit/src/scene/sceneTrialHistory.ts:80 (sceneTrialHistory)
- scenario: Record a scene edit on the main stack, open a journal and edit in it, then add and undo an annotation mark. Suspend or cancel the journal. The source immediately reports the older main-stack top with its local entry id and stamp. useCrossRedo compares that top to the journal's previous top and can take the different id, or the same id with a different stamp, as a new edit. The undone mark disappears from redo even though switching stacks made no new edit.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useTrialUndo.ts, packages/labkit/src/trial/trialHistory.ts
- size: design
- cause: switching history stacks is reported as a change of entries within one stack
- confidence: sure

## Unmounting one of two canvases clears the remaining canvas's tool shortcuts
- where: packages/labkit/src/scene/useSceneToolSlot.ts:44 (useSceneToolSlot)
- scenario: Render a main scene canvas and a conditional detail scene canvas in one instrument, both receiving ctx.trial. Close the detail canvas while the main canvas remains mounted with the same tools. The detail cleanup writes undefined to the shared slot, and the main canvas's onToolsCreated effect does not run again because its tools and bindings did not change. The rail loses the main canvas's shortcut hints until it reports again.
- evidence: read
- severity: low
- fix: packages/labkit/src/trial/useTrialToolSlot.ts
- size: design
- cause: shortcut registration has no per-canvas ownership
- confidence: sure

## Files read

packages/labkit/src/scene/TrialSceneCanvas.less
packages/labkit/src/scene/TrialSceneCanvas.stories.tsx
packages/labkit/src/scene/TrialSceneCanvas.tsx
packages/labkit/src/scene/index.ts
packages/labkit/src/scene/sceneArrivals.ts
packages/labkit/src/scene/sceneResets.ts
packages/labkit/src/scene/sceneTrialHistory.ts
packages/labkit/src/scene/useSceneCamera.ts
packages/labkit/src/scene/useSceneRulers.tsx
packages/labkit/src/scene/useSceneToolSlot.ts
packages/labkit/src/scene/useTrialScene.ts
packages/labkit/src/scene/useTrialSceneReset.ts
<!-- done: 8 findings, files read: 12 -->
