## A narrow easing peak can disappear from both the curve and its hit target
- where: packages/ui/src/components/CurveEditor/keyframeCurve.ts:29 (refined)
- scenario: Give a 0-to-1 segment a CSS linear easing with stops rising to 1 at 2% and falling to 0 at 4%, staying at 0 through 6.25% before rising later. The first two samples both have value 0, so the graph draws a flat chord and clicking the actual peak misses the curve.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: subdivision depends on endpoint displacement and ignores easing breakpoints
- confidence: sure

## Pointer menus stop at a layer with no menu handler
- where: packages/ui/src/components/CurveEditor/layerDispatch.ts:59 (dispatchContextMenu)
- scenario: Place a keyframe layer over a custom layer that opens a context menu. Right-click where both layers hit, such as a top-layer key over a lower-layer point. The keyframe layer has no menu handler, but the optional call returns undefined and consumes the routing opportunity, so the lower layer never receives the menu.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a missing handler is treated as an accepting handler
- confidence: sure

## Curve history silently drops changes to control-point IDs
- where: packages/ui/src/components/CurveEditor/setCurveOp.ts:61 (controlPointsEqual)
- scenario: A caller assigns a stable ID to an existing control point using createSetCurveOp, leaving its position and lock status intact. apply returns false and never calls setValue, so the ID used to follow that point through later reorders is never assigned.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: equality predates ControlPoint.id
- confidence: sure

## A later layer's undo can replay an earlier layer's declined proposal
- where: packages/ui/src/components/CurveEditor/layerDispatch.ts:140 (dispatchKey)
- scenario: Two custom counter layers handle Enter without stopping propagation, as in LayeredCurveEditor.editProtocol.test.tsx. Both propose 0 → 1, but the upper owner declines and the lower owner accepts. The lower edit's before snapshot contains the upper proposal of 1. History records this as an upper-layer 1 → 0 change, so undoing the lower counter also sends the upper owner a spurious edit to 1.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx, packages/ui/src/components/CurveEditor/useLayerHistory.ts
- size: design
- cause: proposed values are treated as accepted history baselines
- confidence: sure

## A layer changed by only one of two edits is recorded in both undo steps
- where: packages/ui/src/components/CurveEditor/useLayerHistory.ts:76 (settle)
- scenario: Extend the two-counter Enter example with a third layer whose state the upper counter's owner updates in the same batch. The lower counter edits only itself. Both history entries include the third layer because it differs from both baselines and was not directly edited. The first undo reverts the lower counter and the third layer, leaving the upper counter applied without its companion change.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx, packages/ui/src/components/CurveEditor/layerDispatch.ts
- size: design
- cause: changes to indirectly updated layers are attributed to every edit in the batch
- confidence: sure

## Collapsing a plot axis during a handle drag can discard the edit on that axis
- where: packages/ui/src/components/CurveEditor/keyframeEdits.ts:220 (withHandleAt)
- scenario: Drag a Bézier handle from x fraction 0.25 to 0.5. While the pointer is held, rerender the editor with a collapsed xRange, move vertically and release. The next move starts from the press-time Bézier and skips the x update, so the committed x fraction goes back to 0.25. Reopening the x range shows that the earlier horizontal edit was lost.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a disabled axis falls back to the press-time fraction instead of the last drag fraction
- confidence: sure

## Equal-time keys draw and hit-test easing overshoot that playback skips
- where: packages/ui/src/components/CurveEditor/keyframeCurve.ts:54 (keyframeSegments)
- scenario: Retime a key to exactly the previous key's time using snapX, with values 0 and 1 and an overshooting easing on the later key. Playback jumps directly to the later value at that time. The editor samples the whole easing at a single x and draws a vertical excursion above 1 that can also select the segment.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero-duration pairs are sampled as ordinary eased intervals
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
