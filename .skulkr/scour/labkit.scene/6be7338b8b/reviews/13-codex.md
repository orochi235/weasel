## Reset opens the latest default path instead of the path opened on mount
- where: packages/labkit/src/scene/TrialSceneCanvas.tsx:72 (TrialSceneCanvasInner)
- scenario: Mount with `defaultPathEdit` naming path A, then rerender with a default naming path B while both paths are still in the reset scene. The underlying canvas reads the default once and opens A. Reset reads the latest prop and opens B, although it is documented to reopen the path the canvas opened on.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: read-once default tracked in a latest-value ref
- confidence: sure

## A scene trial can save journal undo entries whose edits are missing from its saved scene
- where: packages/labkit/src/scene/sceneTrialHistory.ts:112 (sceneTrialHistory)
- scenario: Use a path gesture that converts text to outlines in an open journal, as in `packages/path-tools/src/shared/outlineSession.ts`. While the gesture is still open, save the trial. Core's `serializeHistory` folds pending journal edits into the serialized undo stack as though they had committed. `useTrialScene` observes only the parent history, so the saved scene still contains the pre-gesture text. On reload, Undo takes a conversion step against the pre-conversion document. The scene and undo need to agree on which edits were saved.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/useTrialScene.ts
- size: design
- cause: live journal history paired with a committed scene snapshot
- confidence: sure

## A new edit on the trial's marks leaves redo available in a suspended scene journal
- where: packages/labkit/src/scene/sceneTrialHistory.ts:97 (sceneTrialHistory)
- scenario: Make two edits in a journal, undo the second, and suspend the journal. Add a trial annotation, then resume the journal. The trial's cross-history redo invalidation called `dropRedo`, but it skipped the suspended journal, so the old second edit is still redoable after a new change. The trial promises one redo order across the marks and scene.
- evidence: read
- severity: medium
- fix: packages/history/src/journal.ts
- size: design
- cause: redo invalidation only visits active journals
- confidence: likely

## Changing only the zoom axis can leave Lab Zoom showing the previous axis
- where: packages/labkit/src/scene/useSceneCamera.ts:31 (useSceneCamera)
- scenario: At scale x=2 and y=1, switch viewport zoom from x-only to y-only without changing the view or min/max. The live getter now measures 100%, but the camera's subscriptions only report view changes and numerical range changes. Lab Zoom can keep displaying 200% and computing button availability from that reading until another notification. An axis change that changes the reading should notify it.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/cameraRange.ts
- size: function
- cause: change detection omits the axis used to measure zoom
- confidence: sure

## An explicit layer order can hide the offered guides while they still snap
- where: packages/labkit/src/scene/useSceneRulers.tsx:75 (useSceneRulers)
- scenario: Use a `TrialSceneCanvas` with an explicit `layerOrder` to order its scene and overlays. Turn on guides and snap in the trial. The added guides layer uses a generated ID absent from that order, and Canvas only paints listed layers. The snap source is still installed, so objects snap to invisible guides. The wrapper should wire the offered guides into the explicit order as well.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/TrialSceneCanvas.tsx
- size: function
- cause: the injected layer is omitted from the explicit layer order
- confidence: sure

## The trial's custom chrome can keep showing the old scene zoom
- where: packages/labkit/src/scene/useSceneCamera.ts:44 (useSceneCamera)
- scenario: Render the current zoom from the trial chrome context, then zoom a scene canvas with the wheel while its bounds and zoom range stay the same. The camera's live scale changes, but the trial chrome memo reads it through `zoomOf(drawn)` and observes only the range. The stored trial view is untouched, so the custom chrome can keep showing the old scale while Lab Zoom shows the new one.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useTrialChromeContext.ts
- size: function
- cause: trial chrome does not subscribe to the live scene zoom it reads
- confidence: sure

## The first tools callback can have its tool pick overwritten by slot synchronization
- where: packages/labkit/src/scene/useSceneToolSlot.ts:54 (useSceneToolSlot)
- scenario: Mount with the trial slot on Select and the canvas default on Rect. In the first `onToolsCreated` callback, call `tools.setActive('ellipse')` to restore the instrument's preferred tool. The callback has already made Ellipse live, but the first report still names Rect and bypasses the stale-report check. Settling pushes Select over Ellipse. The chaining code is intended to preserve a tool change made by the callback.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first report bypasses the live active-tool check after calling the client
- confidence: sure

## A scene edit made by a reset listener is visible but goes unsaved
- where: packages/labkit/src/scene/sceneArrivals.ts:147 (load)
- scenario: Use the exported `useTrialSceneReset` hook to add a default mark after reset, for example from current instrument settings. The listener runs after the new nodes load, but the arrival is still marked pending. The edit records normally in scene history while `useTrialScene` suppresses its state write. Reloading or cloning the reset trial before another scene edit loses the mark. A post-reset edit should persist as an edit of the newly loaded scene.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/useTrialScene.ts
- size: function
- cause: reset listeners run inside the state-load write suppression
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
