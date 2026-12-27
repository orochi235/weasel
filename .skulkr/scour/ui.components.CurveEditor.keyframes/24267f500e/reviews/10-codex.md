## Narrow peaks in easing curves can disappear from the graph and its hit test
- where: packages/ui/src/components/CurveEditor/keyframeCurve.ts:29 (refined)
- scenario: Use `{ linear: [[0, 0], [0.52, 0], [0.53, 1], [0.54, 0], [0.6, 0], [1, 1]] }` as the easing between keys with values 0 and 1. On an 800-pixel-wide plot playback has a 16-pixel-wide peak, but the initial samples at 0.5 and 0.5625 both return 0. Refinement skips that interval, so the graph and its pointer target stay on the baseline there.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/keyframeCurve.ts
- size: function
- cause: subdivision requires a difference between endpoint values
- confidence: sure

## A clipped segment touching the plot at one endpoint can be keyboard-selected but cannot be hit
- where: packages/ui/src/components/CurveEditor/keyframeCurve.ts:133 (keyframeHitAt)
- scenario: With `clip` on and a plot showing time 0..1, place a rising linear segment from time -1 to time 0. Its stroked path reaches the left edge and its segment target stays in the tab order. Set the key hit radius to 2 pixels and leave the curve radius at 6. A press 4 pixels inside the plot from the endpoint is within segment reach and outside key reach, but the segment is skipped because `insideWidth` returns only one point.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CurveEditor/hitTest.ts
- size: function
- cause: a clipped polyline with one point is skipped
- confidence: sure

## A handle drag loses its last position on an axis that collapses mid-drag
- where: packages/ui/src/components/CurveEditor/keyframeEdits.ts:221 (withHandleAt)
- scenario: Drag a handle horizontally from a control fraction of 0.25 to 0.5, then have the controlled editor set equal x-range endpoints during the drag. On the next move or release, the x axis is held but the handle's x fraction resets to 0.25. Completing the drag commits the original horizontal fraction instead of the last edited one. Key drags retain their last coordinate when the same axis collapses.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/keyframeEdits.ts
- size: function
- cause: held axes are rebuilt from press-time controls
- confidence: sure

## A zero-duration segment draws easing overshoot that playback cannot visit
- where: packages/ui/src/components/CurveEditor/keyframeCurve.ts:55 (keyframeSegments)
- scenario: Put keys with values 0 and 1 at the same time, with `easeOutBack` on the second key. The editor samples the easing through a rise above 1 at that time, and the extra height can take segment presses. There is no time between those keys for playback to overshoot. The riser should connect the two values directly.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CurveEditor/keyframeCurve.ts
- size: line
- cause: zero-duration spans are sampled as ordinary eased intervals
- confidence: sure

## Zooming a clipped graph can generate a large polyline wholly outside the viewport
- where: packages/ui/src/components/CurveEditor/keyframeCurve.ts:29 (refined)
- scenario: Render a 400×300 clipped view with both axes zoomed to 0.001..0.002 and a linear segment between (0.5, 0.5) and (1, 1). The segment is entirely outside the x clip, but the refinement creates about 262,000 points before rendering or hit testing can discard it. Panning the plot or pressing inside it repeats this work for an invisible straight segment.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/keyframeCurve.ts, packages/ui/src/components/CurveEditor/keyframeMarks.tsx
- size: function
- cause: subdivision uses the full projected span before horizontal clipping
- confidence: sure

## A set-curve op silently drops edits to anchor IDs
- where: packages/ui/src/components/CurveEditor/setCurveOp.ts:61 (controlPointsEqual)
- scenario: Apply a set-curve op whose replacement point has the same x, y, and lock state but gains an `id` so a later drag can track it across reorders. The op returns false and never calls the adapter, leaving the point without the ID and creating no undo entry.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/setCurveOp.ts
- size: line
- cause: equality ignores point identity fields
- confidence: sure

## Insertion can duplicate a point the owner already accepted
- where: packages/ui/src/components/CurveEditor/pointsPart.ts:76 (addedPoint)
- scenario: Click to insert a point and keep the pointer down. The controlled `onInput` stores copies of the proposed points and normalizes a neighboring point at the same time. The accepted insertion has neither the sent object's identity nor the expected neighbor content, so the draft overlays another point over the owner's already accepted list. A subsequent move can insert the second point into the owner's value as well.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/pointsPart.ts
- size: design
- cause: an unrecognized accepted insertion is treated as still awaiting insertion
- confidence: sure

## Undo of a drag can revert an unrelated layer update received during the drag
- where: packages/ui/src/components/CurveEditor/useLayerHistory.ts:75 (settle)
- scenario: Drag a key on layer A while a timer refreshes layer B independently. Release the key and let A accept the edit. History compares both layers with the pointer-down snapshot and includes B in A's undo entry, so Undo sends B's stale value back even though A's edit never changed B.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx, packages/ui/src/components/CurveEditor/useLayerHistory.ts
- size: design
- cause: any layer change after pointer-down is attributed to the active edit
- confidence: sure

## Removing a dragged key can transfer its selection to an unrelated key
- where: packages/ui/src/components/CurveEditor/keyframeEdits.ts:64 (resolvedDrag)
- scenario: Start dragging the second of three keys with distinct IDs, then have the owner remove that key while preserving the editor state fields. Resolution drops the drag but leaves `selectedKey` at index 1, so the third key becomes current without being selected. Removing the destination of a dragged handle similarly leaves `selectedSegment` pointing at the successor and can show that segment's handles.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx
- size: function
- cause: target loss clears the drag while retaining its positional selection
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

<!-- done: 9 findings, files read: 14 -->
