## Keyboard context menus can act on a different mark in the focused layer
- where: packages/ui/src/components/CurveEditor/layerDispatch.ts:45 (dispatchContextMenu)
- scenario: Use the point plotter with two free points at the same coordinates. Tab to the second point and press the menu key. The editor sends the focused point's center, but dispatch runs the pointer hit test there and the first point wins the distance tie. The function layer receives that first point as the deletion target.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx, packages/ui/src/components/CurveEditor/layerTypes.ts, packages/ui/src/components/CurveEditor/createFunctionLayer.tsx
- size: design
- cause: keyboard target resolved through pointer hit priority
- confidence: sure

## A stepped easing is drawn and hit-tested as a ramp before each jump
- where: packages/ui/src/components/CurveEditor/keyframeCurve.ts:34 (keyframeSegments)
- scenario: Plot a segment from 0 to 1 with easing `{ steps: 1 }` on an 800 px wide plot. Animator holds the old value to the end, but the final two polyline samples draw a 50 px wide diagonal. Pressing the actual held value near the right edge can miss, while pressing the invented ramp can select the segment.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/keyframeMarks.tsx
- size: function
- cause: uniform samples joined across easing discontinuities
- confidence: sure

## Joining neighboring segments drops the start of a jump-start easing
- where: packages/ui/src/components/CurveEditor/keyframeMarks.tsx:159 (keyframeMarks)
- scenario: Give the third key a `{ steps: 4, jump: 'start' }` easing. Its segment's first sample starts one quarter of the way up the value span, but the visible path drops that sample and connects the previous segment's endpoint directly to the second sample. The transparent segment target and geometry hit test retain the first sample, so they disagree with the displayed path at the boundary.
- evidence: read
- severity: medium
- size: line
- cause: adjacent segment samples assumed to share an endpoint
- confidence: sure

## A clipped segment can intercept a press outside the drawn plot
- where: packages/ui/src/components/CurveEditor/keyframeCurve.ts:69 (keyframeHitAt)
- scenario: Enable clipping on a time window with a segment continuing past its right edge, then press that continuation in the SVG's CSS letterbox margin. Anchors are filtered for clipping, but segment hit testing uses the full samples and dispatch asks for hits before checking plot bounds. The invisible continuation can select the segment and absorb the press.
- evidence: read
- severity: low
- size: function
- cause: only anchor hit testing observes clipping
- confidence: sure

## Nullable custom-layer states cannot preview a cleared value
- where: packages/ui/src/components/CurveEditor/useLayerGesture.ts:66 (useLayerGesture)
- scenario: A `CustomLayer<Item | null>` has an item and its drag returns null when the pointer leaves a drop region. The move is interpreted as no update. If the pointer is released there, both the same-position and newly placed release paths keep the previous item rather than passing null to the final state. The Escape path also drops a null from onCancel by passing it through editRun.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/controlDrag/editRun.ts
- size: function
- cause: null state used as the no-update sentinel
- confidence: sure

## Declining an edit after undo discards the redo branch
- where: packages/ui/src/components/CurveEditor/useLayerHistory.ts:55 (record)
- scenario: Commit an edit, undo it, then make a new proposed edit that the controlled consumer declines in onChange. The prior redo is discarded when recordEntry runs even though the controlled value stayed at the undone state. The later no-op skipping in step cannot recover the discarded branch.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx, packages/ui/src/components/CurveEditor/CustomLayer.tsx
- size: design
- cause: history recorded before the controlled result is known
- confidence: sure

## Coalescing can combine operations targeting different curves
- where: packages/ui/src/components/CurveEditor/setCurveOp.ts:43 (createSetCurveOp)
- scenario: Use one SetCurveAdapter for two curves and give both operations the same semantic key, such as `'drag'`. Within a configured history coalescing window, history matches the operations by that key, keeps the first curve's inverse and the second curve's forward operation. Undo then leaves the second curve edited.
- evidence: read
- severity: medium
- size: line
- cause: coalescing identity omits the target curve id
- confidence: sure

## Canceling a point insertion can delete an unrelated point after a concurrent replacement
- where: packages/ui/src/components/CurveEditor/pointsPart.ts:74 (addedPoint.write)
- scenario: Start an insertion drag with the point plotter and write back its preview. While the pointer is held, replace the inserted point with an independently added point at the same position in the list, such as from a data refresh. On Escape, the inserted point's identity is gone but the list length is unchanged. The fallback matches its old index and removes the fresh point, even though the insertion has already been removed by the consumer.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/CurveEditor.tsx, packages/ui/src/components/CurveEditor/gestureTarget.ts
- size: design
- cause: same-length replacement treated as evidence of point identity
- confidence: sure

## Bézier handles can display outside the effective segment even when playback clamps them
- where: packages/ui/src/components/CurveEditor/keyframeEdits.ts:36 (bezierOf)
- scenario: Edit an imported key with easing `{ bezier: [-0.2, 0.25, 0.8, 1] }`. The animator clamps the first x control to 0, but the editor places its handle at −0.2 of the segment span, potentially clipping it away. When reached by keyboard on an unclipped plot, even an Up arrow snaps that handle sideways because nudgedBezier clamps x on every call.
- evidence: read
- severity: low
- size: function
- cause: handle display reads raw control points while playback uses normalized controls
- confidence: sure

## Handle marks and curve preview can show different segments during a drag
- where: packages/ui/src/components/CurveEditor/keyframeEdits.ts:172 (withHandleAt)
- scenario: Drag a selected segment's handle while the controlled consumer inserts an earlier key and keeps the same selectedSegment index. The gesture tracks the original target by identity and writes its new index into drag.segment, but withHandleAt leaves selectedSegment at the old index. The curve preview alters the tracked segment while the visible handles and selection band stay on another segment. The drop edits the tracked segment with the selection still on the wrong one.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx
- size: function
- cause: tracked segment index updates the drag without updating the selection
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

<!-- done: 10 findings, files read: 14 -->
