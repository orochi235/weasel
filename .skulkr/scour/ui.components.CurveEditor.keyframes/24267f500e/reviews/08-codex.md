## Sampling can erase a short peak in a piecewise-linear easing
- where: packages/ui/src/components/CurveEditor/keyframeCurve.ts:61 (keyframeSegments)
- scenario: Set the later key's easing to `{ linear: [0, [0, 0.25], [1, 0.28], [0, 0.3125], 1] }`. On a 600 px plot, the peak spans more than 30 px, but its two surrounding samples have the same height and refinement never looks between them. The drawn line and segment hit test both miss the peak that playback reaches.
- evidence: read
- severity: medium
- size: function
- cause: fixed sample grid ignores explicit easing breakpoints
- confidence: sure

## Tied key times can draw and expose a segment overshoot that never plays
- where: packages/ui/src/components/CurveEditor/keyframeCurve.ts:52 (keyframeSegments)
- scenario: Snap a later key onto its predecessor's time while keeping their different values and an overshooting easing such as easeOutBack. The editor runs the whole easing at one x, making a vertical spike beyond both keys and a selectable hit region on the spike. Playback has no time interval in which to run that easing and resolves the tied time to the later value.
- evidence: read
- severity: low
- size: function
- cause: zero-duration pair treated as an interpolated segment
- confidence: sure

## A menu-less overlay blocks context menus on the layer below it
- where: packages/ui/src/components/CurveEditor/layerDispatch.ts:59 (dispatchContextMenu)
- scenario: Put a keyframe layer over a function layer and right-click where the keyframe segment overlaps a function anchor. Both hit tests succeed. The keyframe layer has no context-menu handler, yet optional invocation yields undefined and the dispatcher ends routing. The function layer's anchor menu never receives the event.
- evidence: read
- severity: medium
- size: line
- cause: missing handler treated as accepting a menu
- confidence: sure

## Renaming a control point's ID is silently dropped by the history op
- where: packages/ui/src/components/CurveEditor/setCurveOp.ts:61 (controlPointsEqual)
- scenario: Use the documented createSetCurveOp adapter to update a point's ID from `old` to `new` while preserving its position and locked flag. Apply returns false, so the adapter retains the old ID and subsequent identity-based tracking still uses it.
- evidence: read
- severity: medium
- size: line
- cause: equality omits the point's stable ID
- confidence: sure

## An inserted point loses its drag when a sibling changes after normalization
- where: packages/ui/src/components/CurveEditor/pointsPart.ts:75 (addedPoint)
- scenario: A controlled CurveEditor assigns an ID or rounds coordinates when accepting a newly inserted anchor. The first read recognizes the replacement by matching its neighbors. While the button is still down, the owner updates a different anchor, leaving the accepted inserted object in place. The edit loses the insertion and ends, because its identity check still uses the original proposal and its content check requires every sibling to match.
- evidence: read
- severity: medium
- size: function
- cause: accepted insertion identity is never retained
- confidence: sure

## Undoing a drag rolls back unrelated layer updates that arrived during it
- where: packages/ui/src/components/CurveEditor/useLayerHistory.ts:75 (settle)
- scenario: Start dragging an anchor on layer A. Before releasing, let the owner update layer B independently, for example from a live data feed. Release A and undo. B is restored to its pre-press state together with A even though B's update was unrelated to the edit.
- evidence: read
- severity: medium
- size: design
- cause: whole-editor press snapshot attributes later updates to the drag
- confidence: sure

## Undo can apply a proposal that another layer declined
- where: packages/ui/src/components/CurveEditor/useLayerHistory.ts:75 (settle)
- scenario: Two custom layers handle one key without the upper layer preventing default. The upper layer proposes changing 0 to 1 and its owner declines. The lower layer proposes changing 0 to 2 and its owner accepts. dispatchKey supplies the upper layer's proposal as part of the lower layer's before snapshot. Only the lower layer lands, so settling records the unchanged upper layer as if it had moved from 1 back to 0. Undo offers 1 to the upper layer again and can apply the previously declined proposal.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/layerDispatch.ts, packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx
- size: design
- cause: pending proposals used as the undo baseline for other layers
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
<!-- done: 7 findings, files read: 14 -->
