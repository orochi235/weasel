## Step easing is drawn and hit-tested as a ramp
- where: packages/ui/src/components/CurveEditor/keyframeCurve.ts:33 (keyframeSegments)
- scenario: On an 800 px wide plot, keys at 0 and 1 with values 0 and 1 and an incoming easing of { steps: 1 } should show the held value until the final key. The last two uniform samples are joined by a 50 px diagonal, showing intermediate values that playback never takes and letting the diagonal take segment hits.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/keyframeMarks.tsx
- size: design
- cause: continuous chord interpolation across easing discontinuities
- confidence: sure

## Clipped-away segments can still take a pointer hit
- where: packages/ui/src/components/CurveEditor/keyframeCurve.ts:68 (keyframeHitAt)
- scenario: With clipping on and a segment ending two plot pixels left of the viewport, click just inside the left edge near its endpoint. No part of the segment is visible, but its uncut samples are within the curve hit radius. The layer can select the invisible segment and consume a press that should reach another layer or empty space.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: curve hit testing ignores clipping
- confidence: sure

## Normalizing a reordered key leaves focus on the neighbor
- where: packages/ui/src/components/CurveEditor/keyframeMarks.tsx:120 (keyMarks)
- scenario: A controlled editor rounds time to frames on input. Nudge a focused key past its neighbor, and accept its new index while rounding its time slightly. The old indexed diamond now represents the neighbor, and the scheduled focus transfer rejects the moved diamond because its center differs from the unrounded prediction. The next arrow edits the neighbor.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx
- size: design
- cause: focusable key identity is the sorted position
- confidence: likely

## Keyboard menus can target a different mark in the focused layer
- where: packages/ui/src/components/CurveEditor/layerDispatch.ts:47 (dispatchContextMenu)
- scenario: A CustomLayer supplies two overlapping focusable markers and a context-menu handler. Tab to the lower marker and press the menu key. The positional hit test resolves its center to the upper marker, so the menu receives the wrong payload despite the browser identifying the focused marker in the event.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/layerTypes.ts, packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx
- size: design
- cause: keyboard target resolved by pointer proximity
- confidence: sure

## Canceling a declined insertion can delete an existing point
- where: packages/ui/src/components/CurveEditor/pointsPart.ts:70 (addedPoint)
- scenario: Start dragging a new middle point between A and B. The controlled owner declines the insertion but independently appends C while the drag is active. The list now has the length expected after insertion, so the fallback tracks B at the insertion slot. Escape splices out B even though the inserted point was never accepted. A, B, and C should survive.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/gestureTarget.ts
- size: design
- cause: insertion identity inferred from list length alone
- confidence: sure

## Undoing one layer can discard an independent change to another
- where: packages/ui/src/components/CurveEditor/useLayerHistory.ts:46 (useLayerHistory)
- scenario: Edit layer A, then use an external control to update independent layer B. Press Undo in the curve editor. Restore compares every registered layer with the pre-edit snapshot and publishes the old B state too. Undoing A should preserve B's later change.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx, packages/ui/src/components/CurveEditor/CustomLayer.tsx
- size: design
- cause: replay restores every snapshot difference
- confidence: sure

## A declined layer edit clears the redo stack
- where: packages/ui/src/components/CurveEditor/useLayerHistory.ts:57 (useLayerHistory)
- scenario: Undo an accepted edit, then drag a layer whose owner only writes accepted changes from onChange and declines this drag. Its draft reaches the commit callback and pushes history before the owner's decision. Even though the controlled state stays at the undone value, the earlier accepted edit can no longer be redone.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx, packages/ui/src/components/CurveEditor/CustomLayer.tsx
- size: design
- cause: history records requested edits before observing accepted state
- confidence: sure

## A nullable custom layer cannot clear its state through a drag move
- where: packages/ui/src/components/CurveEditor/useLayerGesture.ts:61 (useLayerGesture)
- scenario: A CustomLayer uses state of type Point | null and returns null once a dragged marker crosses a removal boundary. The move is dropped by editRun's null sentinel, and a release at that boundary also falls back to the preceding state. The marker survives even though the layer returned the valid cleared state.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: nullable payload used as a no-update sentinel
- confidence: sure

## Horizontal clipping cuts off curves vertically too
- where: packages/ui/src/components/CurveEditor/keyframeMarks.tsx:30 (PlotWidth)
- scenario: Show a 0–1 y window on a 100 px plot with x clipping enabled and a segment reaching value 3 inside the visible x span. In a layout that shows SVG overflow, the key at value 3 can still draw, but the curve approaching it is cut at one plot height above the plot by the clip rectangle. The documented horizontal clip should preserve that part of the curve.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: finite vertical extent on horizontal clip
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
