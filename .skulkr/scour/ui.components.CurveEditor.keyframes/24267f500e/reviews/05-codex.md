## Step easing is drawn and hit-tested as a ramp before each jump
- where: packages/ui/src/components/CurveEditor/keyframeCurve.ts:32 (keyframeSegments)
- scenario: A segment goes from 0 to 1 with { steps: 1 }. Playback holds 0 until the destination key. The last two samples are connected diagonally, so the plot shows intermediate values over the last sixteenth of the segment and clicks on that ramp select it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/keyframeMarks.tsx
- size: function
- cause: uniform samples joined across discontinuities
- confidence: sure

## Rendered Bézier handles disagree with the curve's clamped controls
- where: packages/ui/src/components/CurveEditor/keyframeCurve.ts:77 (handlePoints)
- scenario: A key has a Bézier with x1 = -0.2. The easing resolver treats x1 as 0, but rendering and hit testing place the first handle left of its segment. With clipping at the start of the segment the handle can disappear even though its effective position is on the boundary.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CurveEditor/keyframeEdits.ts
- size: line
- cause: handle geometry reads raw controls
- confidence: sure

## Unclipped keys outside the model range can be visible yet skipped by Tab
- where: packages/ui/src/components/CurveEditor/keyframeMarks.tsx:126 (keyMarks)
- scenario: With clip disabled and a key just left of the model range, the diamond can extend visibly into the plot and can be clicked. It is removed from sequential focus anyway, while an unclipped Bézier handle at the same x keeps its tab stop.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconditional range check for key focus
- confidence: sure

## Keyboard menus can act on a different overlapping mark
- where: packages/ui/src/components/CurveEditor/layerDispatch.ts:40 (dispatchContextMenu)
- scenario: A custom layer renders two focusable marks at the same point and opens different menus for their hit payloads. Focusing the mark underneath and pressing the menu key selects the correct layer by containment, but geometric hit testing still returns the upper mark. The callback should receive the focused mark's hit.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/layerTypes.ts
- size: design
- cause: keyboard target identity is discarded
- confidence: sure

## Undo restores updates unrelated to the recorded edit
- where: packages/ui/src/components/CurveEditor/useLayerHistory.ts:50 (useLayerHistory)
- scenario: Change layer A, then let an upstream control update layer B without a curve edit. Undoing the edit to A also commits B's older state. Even if A's consumer declined the edit, undo can count the unrelated change to B as the edit it restored.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx
- size: design
- cause: snapshots are diffed at undo time without edit ownership
- confidence: sure

## Nullable layer states cannot be previewed or committed by a drag move
- where: packages/ui/src/components/CurveEditor/useLayerGesture.ts:67 (useLayerGesture)
- scenario: A custom layer typed as Point | null returns null from onMove when dragged into a removal zone. The drag treats that return as no update, and the release path also falls back to the previous point. Returning null should clear the point.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/controlDrag/editRun.ts
- size: function
- cause: null is both a valid state and the no-update sentinel
- confidence: sure

## A nullable layer cannot restore null explicitly on cancellation
- where: packages/ui/src/components/CurveEditor/useLayerGesture.ts:67 (useLayerGesture)
- scenario: A Point | null layer begins with a point and returns null from onCancel to clear it. Escape goes through editRun, which converts null into an omitted restore argument and restores the original point. The editor's direct cancel path forwards the explicit null.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/controlDrag/editRun.ts
- size: function
- cause: cancellation paths disagree about null
- confidence: sure

## Cancelling a declined insertion can delete an independently added point
- where: packages/ui/src/components/CurveEditor/pointsPart.ts:74 (addedPoint)
- scenario: A controlled CurveEditor declines a drag's insertion preview, then independently adds a different point before Escape. The list now has the length expected after the preview, so the insertion tracker falls back to the old insertion index. Cancellation can emit a list that deletes the point at that index even though the insertion it is cancelling was never accepted.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/gestureTarget.ts
- size: function
- cause: list length alone is treated as acknowledgement of insertion
- confidence: likely

## A key drag can preview movement of the wrong key after an upstream insertion
- where: packages/ui/src/components/CurveEditor/keyframeMarks.tsx:156 (keyframeMarks)
- scenario: Drag the second key and have the controlled owner insert a key before it while preserving the drag state. Before the next pointer event, the preview applies the stored index to the new list and moves the key now occupying that index. The gesture's commit follows the pressed key by identity, so the preview and drop can edit different keys.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx, packages/ui/src/components/CurveEditor/keyframeEdits.ts
- size: design
- cause: render uses a stale positional target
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
