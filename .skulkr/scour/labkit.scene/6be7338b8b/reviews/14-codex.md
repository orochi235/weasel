## Reset reads a new default path that the canvas never opened on
- where: packages/labkit/src/scene/TrialSceneCanvas.tsx:72 (TrialSceneCanvasInner)
- scenario: Mount with defaultPathEdit for path A, then rerender the same canvas with a default for path B, for example after an instrument changes which path its params name. SceneCanvas reads the default once, so it opened on A. Reset now opens B and applies B's anchor selection. Reset should restore the opening used at mount.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: live read of a mount-only default
- confidence: sure

## A save during a journal pairs the old scene with undo for the edited scene
- where: packages/labkit/src/scene/sceneTrialHistory.ts:117 (sceneTrialHistory.serialize)
- scenario: In a scene trial, move a node inside a history journal and save the trial before committing, for example during a journal-backed anchor drag like RepresentationPanel's. useTrialScene observes the parent stack, so state.scene still describes the pre-drag document. Scene.serializeHistory includes open journal writes as if committed. A reload can therefore start at the old position with an undo entry describing a move already applied. The saved document and history should represent the same point in the edit.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/useTrialScene.ts
- size: design
- cause: document and undo use different journal boundaries
- confidence: sure

## Guide snapping can collide with a source from an included preset
- where: packages/labkit/src/scene/useSceneRulers.tsx:32 (guidesName)
- scenario: Pass a composite FeaturePreset whose includes contain a snap source named lk-guides. Enable Guides and Snap, then begin a snapping gesture. The allocator sees only the top-level preset and chooses lk-guides too, but SceneCanvas expands includes and assertSnapSourceIds throws when the gesture starts. The generated name should avoid every active preset source.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: name allocation ignores included presets
- confidence: sure

## The guide snap switch does not take effect in an active drag
- where: packages/labkit/src/scene/useSceneRulers.tsx:85 (useSceneRulers)
- scenario: Start moving a shape with guide snapping on and turn Snap or Guides off while the drag is held, for example with a second input. The canvas captures the source list when the snap session begins and this source reads getGuides unconditionally, so the moving shape still snaps to hidden or disabled guides until release. The guide source should honor the live switches on each sample.
- evidence: read
- severity: low
- fix:
- size: function
- cause: render-time source gating for a captured snap session
- confidence: sure

## A reset subscriber's scene edit is never written to trial state
- where: packages/labkit/src/scene/sceneArrivals.ts:147 (load)
- scenario: An instrument uses useTrialSceneReset to apply a scene batch after the fresh scene has loaded, for example to reapply a style from the current instrument configuration to the reset selection. The batch records an undo step and changes the live scene, but useTrialScene skips the history notification because the completed arrival is still marked pending. Cloning or saving before another scene edit loses the batch. After-load callbacks should run once the arrival and its paired history have settled.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/useTrialScene.ts
- size: function
- cause: reset event emitted before the arrival leaves the pending state
- confidence: sure

## The first tool report can undo the caller's activation in onToolsCreated
- where: packages/labkit/src/scene/useSceneToolSlot.ts:55 (useSceneToolSlot)
- scenario: Mount a canvas with Select in the trial slot and both Select and Rect registered. The caller activates Rect from the first onToolsCreated callback, using the API just handed to it. The code skips the activeNow comparison on the first report and pushes Select over the caller's live Rect selection. The deliberate activation should survive and be reported to the trial.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: initial report bypasses the stale-active check
- confidence: sure

## The lab enables zoom controls for a controlled canvas that cannot change view
- where: packages/labkit/src/scene/useSceneCamera.ts:43 (useSceneCamera)
- scenario: Render TrialSceneCanvas with a fixed view prop and omit onViewChange, as allowed for a read-only camera. The lab offers zoom in and out based on viewport.zoom and the displayed scale. Clicking them calls imperative setView, which SceneCanvas ignores because the controlling prop has no change handler. The lab controls should reflect the fixed camera's effective range.
- evidence: read
- severity: low
- fix: packages/labkit/src/scene/TrialSceneCanvas.tsx
- size: function
- cause: zoom capability derived without checking camera writability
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

<!-- done: 7 findings, files read: 12 -->
