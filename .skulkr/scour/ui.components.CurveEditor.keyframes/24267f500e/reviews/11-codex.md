## A keyframe curve can omit a tall peak between two samples
- where: packages/ui/src/components/CurveEditor/keyframeCurve.ts:30 (refined)
- scenario: Plot keys from (0, 0) to (1, 1) over an 800×100 plot with the second key's CSS linear easing set to `{ linear: [0, [0, 0.5], [1, 0.52], [0, 0.54], 1] }`. The easing spikes to the top of the plot at 52%, but the samples at 50% and 56.25% differ by under one plot pixel in y. Refinement skips that interval, leaving the visible and hittable line near the bottom where playback reaches the top.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flat endpoint samples hide interior easing breakpoints
- confidence: sure

## Curve history drops point ID changes
- where: packages/ui/src/components/CurveEditor/setCurveOp.ts:61 (controlPointsEqual)
- scenario: Use the documented createSetCurveOp adapter to rename a point from id 'start' to 'intro' while keeping its coordinates and lock. apply returns false without calling setValue. A consumer cannot apply or undo that rename through the op even though the IDs change how active drags track points.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: equality omits point identity metadata
- confidence: sure

## A copied inserted point stops tracking when its neighbor changes
- where: packages/ui/src/components/CurveEditor/pointsPart.ts:77 (addedPoint)
- scenario: In the documented controlled CurveEditor workflow, copy the point objects when accepting onInput. Click to insert a middle point, let the editor see the accepted copy, then change an endpoint from another control while keeping the middle point in place. The next read says the middle point disappeared because its neighbors changed and its reference differs from the originally proposed object. The edit closes and Escape leaves the inserted point in the consumer's list instead of removing it and preserving the endpoint change.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: accepted copied point never becomes the tracked object
- confidence: sure

## Undo can replay an edit a different layer declined
- where: packages/ui/src/components/CurveEditor/useLayerHistory.ts:75 (settle)
- scenario: Adapt the two-layer Enter example in LayeredCurveEditor.editProtocol.test.tsx so the top counter declines its proposed 0→1 update and the bottom counter accepts its own 0→1 update. The bottom edit's before snapshot contains the top proposal from dispatchKey's made map. Since only the bottom landed, settle includes the top's proposal-to-actual difference in the bottom's undo step. If the top owner accepts updates by the time Undo is pressed, Undo sets the top counter to 1 while restoring the bottom to 0.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/layerDispatch.ts, packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx
- size: design
- cause: speculative proposals enter other layers' undo snapshots
- confidence: sure

## Undo takes back another layer's independent change during a drag
- where: packages/ui/src/components/CurveEditor/useLayerHistory.ts:75 (settle)
- scenario: Drag a key on one layer, let an independent timer or external control update another layer while the pointer is held, then release. The undo snapshot compares all layers at pointerdown with all layers after release. Undoing the key move also restores the unrelated layer to its old value even though its update was never part of the edit.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx
- size: design
- cause: all changes over the gesture lifetime are attributed to its commit
- confidence: sure

## Releasing at a failed move can commit the previous preview
- where: packages/ui/src/components/CurveEditor/useLayerGesture.ts:82 (useLayerGesture)
- scenario: A CustomLayer gesture has previewed a move to x=20, then its onMove throws at x=30, as the throwing gesture in useLayerGesture.test.ts does on its release path. This time deliver x=30 as a pointermove followed by pointerup at the same point. The dispatcher logs the move error and its control drag remembers x=30 as the last position. The layer runner then skips placing the release because the position did not change, and commits the x=20 preview. If x=30 arrives only as pointerup, the release path catches the same error and cancels. The same failed drop should cancel in both event sequences.
- evidence: read
- severity: low
- fix:
- size: function
- cause: move failure leaves an earlier preview eligible to commit
- confidence: sure

## Files read

packages/ui/src/components/CurveEditor/keyframeCurve.ts
packages/ui/src/components/CurveEditor/keyframeEdits.ts
packages/ui/src/components/CurveEditor/keyframeMarks.tsx
packages/ui/src/components/CurveEditor/layerCtx.ts
packages/ui/src/components/CurveEditor/layerDispatch.ts
packages/ui/src/components/CurveEditor/layerHost.ts
packages/ui/src/components/CurveEditor/layerMarks.ts
packages/ui/src/components/CurveEditor/layerTypes.ts
packages/ui/src/components/CurveEditor/pointsPart.ts
packages/ui/src/components/CurveEditor/presets.ts
packages/ui/src/components/CurveEditor/setCurveOp.ts
packages/ui/src/components/CurveEditor/useLayerGesture.ts
packages/ui/src/components/CurveEditor/useLayerHistory.ts
packages/ui/src/components/CurveEditor/useLayerPresses.ts

<!-- done: 6 findings, files read: 14 -->
