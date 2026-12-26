## Reset reads a changed default path instead of the opening path
- where: packages/labkit/src/scene/TrialSceneCanvas.tsx:72 (TrialSceneCanvasInner)
- scenario: Mount with selected path A as defaultPathEdit, then change the prop to another opening for A with different anchor indices. SceneCanvas seeds its opening on mount, but Reset reads the latest prop and selects the new anchor indices instead of restoring the opening selection.
- evidence: read
- severity: low
- fix: packages/labkit/src/scene/TrialSceneCanvas.tsx
- size: line
- cause: live ref for mount-only default
- confidence: sure

## Trial rulers can replace a custom layer supplied by an included preset
- where: packages/labkit/src/scene/useSceneRulers.tsx:26 (guidesName)
- scenario: Give the canvas rulers and a feature bundle whose included preset defines the custom layer lk-guides. SceneCanvas resolves the included preset, but guidesName only scans the top-level bundle, so the generated local layer takes the same slot and overrides the preset's layer. The same shallow scan can assign the guide snap source an id already used by an included preset.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/useSceneRulers.tsx
- size: function
- cause: collision check skips included presets
- confidence: sure

## An annotation edit leaves suspended scene redo reachable
- where: packages/labkit/src/scene/sceneTrialHistory.ts:96 (sceneTrialHistory)
- scenario: Undo an edit within a scene journal, suspend the journal, and draw a new trial annotation. The cross-history redo invalidator calls dropRedo, which skips the suspended journal. Resume it and trial Redo can replay the edit from before the new annotation.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/sceneTrialHistory.ts, packages/history/src/journal.ts
- size: design
- cause: redo invalidation covers only active stacks
- confidence: sure

## Saving a parent edit can persist a suspended journal's canceled changes
- where: packages/labkit/src/scene/useTrialScene.ts:57 (useTrialScene)
- scenario: Move a box in a journal, suspend it, and change a trial setting through the scene-backed history. The parent history push serializes the whole live scene including the journal's still-applied move. Resume and cancel the journal. Cancellation takes the move back without a parent history entry, so persistence and Clone still carry the canceled move.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/useTrialScene.ts
- size: design
- cause: parent-history serialization includes provisional journal edits
- confidence: sure

## Scene edits made by reset subscribers are omitted from trial state
- where: packages/labkit/src/scene/sceneArrivals.ts:77 (createSceneArrivals)
- scenario: A useTrialSceneReset callback adds a mark using the scene's normal tracked add method after reset. The reset event runs after loadState, but pending still points to the arrival, so useTrialScene's history observer suppresses the new mark's write. The mark is visible and undoable while the trial's saved scene still holds the pre-callback reset state.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/sceneArrivals.ts
- size: function
- cause: arrival stays pending through post-load callbacks
- confidence: sure

## The story opens with an invisible rectangle
- where: packages/labkit/src/scene/TrialSceneCanvas.stories.tsx:20 (create)
- scenario: Open the default TrialSceneCanvas story. Its only mark has neither fill nor stroke. The rect fallback painter forwards the absent paints, so the box can be picked but is invisible before selection. Give the seed box a visible paint so the scene the story demonstrates appears on open.
- evidence: read
- severity: low
- fix: packages/labkit/src/scene/TrialSceneCanvas.stories.tsx
- size: line
- cause: seed mark has no paint
- confidence: sure

## Changing the zoom axis leaves the header reading the previous axis
- where: packages/labkit/src/scene/useSceneCamera.ts:31 (useSceneCamera)
- scenario: With a canvas view scaled 2 on x and 4 on y, change viewport.zoom.axis from x to y using local instrument state and keep the same min and max. zoomOf now returns 4, but subscribers hear neither a range change nor a view change. The header can keep displaying 200% and use that value to enable its buttons until another notification.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/useSceneCamera.ts
- size: function
- cause: subscription tracks bounds and view but omits axis
- confidence: sure

## A first tool report can overwrite a pick made by the caller's callback
- where: packages/labkit/src/scene/useSceneToolSlot.ts:55 (useSceneToolSlot)
- scenario: Open a trial with Hand in its slot and Select as the canvas's initial tool. In its first onToolsCreated callback, choose a registered Ellipse tool with setActive. The report still holds its pre-callback active value, and the stale-report guard skips the first report, so startup pushes Hand and overwrites Ellipse despite the explicit callback pick.
- evidence: read
- severity: low
- fix: packages/labkit/src/scene/useSceneToolSlot.ts
- size: function
- cause: initial report bypasses live active-tool check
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
