## Undo reverts unrelated controlled layer updates
- where: packages/ui/src/components/CurveEditor/useLayerHistory.ts:44 (useLayerHistory)
- scenario: Edit layer A, then update layer B from a separate control outside the editor. Undoing the edit of A also commits B's old press-time state, because replay restores every difference from the snapshot, including differences the edit never wrote.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx
- size: design
- cause: replay infers the edit's footprint from current state
- confidence: sure

## Declined edits can evict accepted edits from undo history
- where: packages/ui/src/components/CurveEditor/useLayerHistory.ts:59 (useLayerHistory)
- scenario: Accept a curve edit, then reject 100 further edits in the controlled change handler. Each attempted edit gets an entry before the consumer responds. The 100-entry cap evicts the accepted edit and Undo skips the declined entries without restoring anything.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx
- size: design
- cause: declined edits occupy bounded history slots
- confidence: sure

## Width clipping also cuts off vertical overshoot
- where: packages/ui/src/components/CurveEditor/keyframeMarks.tsx:30 (PlotWidth)
- scenario: Enable clip, then drag a Bezier handle more than a plot height above the visible range while keeping its x within the plot. The handle remains drawn but the stem is cut at minus one plot height, even if the surrounding SVG has room. The documented clip is to plot width.
- evidence: read
- severity: low
- size: function
- cause: fixed vertical extent in horizontal clip
- confidence: sure

## Unclipped off-range marks are skipped by Tab
- where: packages/ui/src/components/CurveEditor/keyframeMarks.tsx:126 (keyMarks)
- scenario: Use the default clip=false and put a key just past the x range where it draws in the surrounding SVG margin. The visible key is pointer-selectable, but Tab skips it. Wholly off-range segment targets have the same problem at line 65, while handles respect the clip option.
- evidence: read
- severity: medium
- size: function
- cause: key and segment tab order ignores clip
- confidence: sure

## A clipped-away segment can take a pointer press
- where: packages/ui/src/components/CurveEditor/keyframeCurve.ts:68 (keyframeHitAt)
- scenario: With clip enabled, extend a segment into a Plot2D margin beyond the right edge. Press on its continuation in that margin. The segment can be selected even though its path is clipped out there. Dispatch checks plot bounds only after trying layer hits.
- evidence: read
- severity: medium
- size: function
- cause: clipping omitted from segment hit testing
- confidence: sure

## Step easing is drawn and hit-tested as a ramp before each jump
- where: packages/ui/src/components/CurveEditor/keyframeCurve.ts:34 (keyframeSegments)
- scenario: Set a segment's easing to the supported { steps: 2 } and give it a substantial rise. The sampled line joins a pre-jump sample to the next level with a diagonal over one sixteenth of the segment. It shows intermediate values the animation never plays and accepts presses along that diagonal.
- evidence: read
- severity: medium
- size: function
- cause: linear chords across easing discontinuities
- confidence: sure

## Keyboard context menus can miss the focused mark
- where: packages/ui/src/components/CurveEditor/layerDispatch.ts:47 (dispatchContextMenu)
- scenario: A function layer uses a custom renderAnchor with its focusable mark offset more than the hit radius from the anchor, such as an SVG label beside it. Focus the mark and press the context-menu key. The editor tests the mark's bounding-box center against the anchor geometry and never calls the layer's keyboard deletion handler, which already knows how to resolve the anchor from the focused target.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/layerTypes.ts, packages/ui/src/components/CurveEditor/createFunctionLayer.tsx
- size: design
- cause: keyboard dispatch gated by pointer geometry
- confidence: sure

## Dragging cannot preview or release into a null layer state
- where: packages/ui/src/components/CurveEditor/useLayerGesture.ts:66 (useLayerGesture)
- scenario: A custom layer uses Item | null and returns null from onMove after dragging its item outside the plot to remove it. No preview is published and a release there commits the old Item. The move adapter uses null as its skip result and the release path at line 76 also discards null.
- evidence: read
- severity: medium
- size: function
- cause: nullable state conflated with absent update
- confidence: sure

## Escape ignores a custom null rollback state
- where: packages/ui/src/components/CurveEditor/useLayerGesture.ts:66 (useLayerGesture)
- scenario: A custom layer with Item | null starts a drag on an existing item and uses onCancel to clear it. Escape restores the original item because editRun converts the null result to undefined. The editor's explicit cancel path at line 57 passes null through, so a context menu cancel can produce a different result.
- evidence: read
- severity: medium
- size: function
- cause: cancellation adapter treats null as default rollback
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
