## A Bézier handle jumps to the pointer on its first drag move
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:126 (handleGesture)
- scenario: Press a few pixels to the right of a visible handle within its hit radius and move one pixel vertically. The handle's x jumps to the press x despite there being no horizontal travel. Returning exactly to the press then jumps it back. Dragging should preserve the initial grab offset as key drags do.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/keyframeCurve.ts, packages/ui/src/components/CurveEditor/keyframeEdits.ts
- size: function
- cause: absolute pointer coordinates used for a proximity hit
- confidence: sure

## Replacing a dragged item in a same-length list retargets the drag
- where: packages/ui/src/components/CurveEditor/gestureTarget.ts:10 (trackedIndex)
- scenario: During a key drag, delete the grabbed key and insert a different key in one controlled state update, retaining the other key objects and keeping the list length. Release the pointer. The replacement at the old index receives the pending drag despite the original key having been removed. Function anchor drags likewise move the replacement on the next pointer move.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx, packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx
- size: design
- cause: unchanged length treated as evidence of item identity
- confidence: sure

## Empty-space insertion can create an anchor outside the visible plot
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:69 (insertPoint)
- scenario: Pan a plot to a visible x window of [5, 10] while the layer's xClamp is [0, 4]. Click at x=6 on an unconstrained click-empty layer. An anchor is added at x=4, outside the plot. The press should add nothing because the two allowed ranges have no intersection.
- evidence: read
- severity: medium
- size: function
- cause: sequential clamps with disjoint ranges
- confidence: sure

## Dragging an unordered anchor in a disjoint plot window breaks its x clamp
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:106 (withAnchorMoved)
- scenario: With xClamp [0, 4] and a plot window beginning at 4.1, an anchor at x=4 can still be within the default hit radius of the visible plot edge. Drag it from there on the default unordered layer. The inverted room bounds force x to 4.1, outside xClamp. The anchor should keep its x when no allowed x is available.
- evidence: read
- severity: low
- size: line
- cause: clamping against an empty intersection
- confidence: sure

## A clipped keyframe curve still selects segments in the hidden area
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:269 (buildKeyframeLayer)
- scenario: Render a clipped timeline window beside another layer with a segment continuing beyond the plot's right edge. A press over the hidden continuation in the SVG can select that segment and claim the press from the layer beneath. The clipped curve should only take segment presses on its visible portion.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/keyframeCurve.ts
- size: function
- cause: clipping applied to key and handle hit tests only
- confidence: sure

## A vertical drag can reverse a constrained curve's anchor order
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:109 (withAnchorMoved)
- scenario: Use pinned-x endpoints and constrain=function with anchors at x=0, 0.1, and 1, and xClamp=[0, 1]. Show the visible x window [0.11, 1] on a 100-pixel plot. The first endpoint is 12.36 pixels outside the plot, so widen the anchor hit radius to 14 pixels using the supported setting. Drag vertically from x=0 at the plot's left edge in plot coordinates. The pinned endpoint jumps to model x=0.11, crossing the middle anchor at x=0.1. The endpoint should stay ordered and pinned during a vertical drag.
- evidence: read
- severity: low
- size: function
- cause: pinned endpoint clamped to the visible window without checking its neighbor
- confidence: sure

## A handle's live preview disappears when its target shifts index
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:126 (handleGesture)
- scenario: Drag a handle on the segment ending at key B, then insert a key before that segment during the drag while preserving B's identity and the round-tripped selection fields. Tracking finds B at its new index and writes drag.segment there, but selectedSegment stays at the old index. The editable handles remain on the old segment or disappear, even though release writes the easing to B. The live selection and handles should follow the tracked segment.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/keyframeEdits.ts
- size: function
- cause: rebasing the drag index without rebasing its selection
- confidence: sure

## A second arrow press before the next frame edits the wrong key after a reorder
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:104 (followFocus)
- scenario: Focus the first key at t=400 with a neighboring key at t=450 and a keyboard step of 100. Press Right to move the focused key to t=500. If a second Right event arrives after React renders but before the scheduled animation frame, the index-keyed DOM node still has focus at index 0 and now represents t=450. The second event nudges that other key instead of continuing to move the originally focused key.
- evidence: read
- severity: medium
- size: function
- cause: focus transfer deferred past the committed reorder
- confidence: sure

## Files read

packages/ui/src/components/CurveEditor/anchorRules.ts
packages/ui/src/components/CurveEditor/createFunctionLayer.tsx
packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx
packages/ui/src/components/CurveEditor/functionAnchorEdits.ts
packages/ui/src/components/CurveEditor/functionCurve.ts
packages/ui/src/components/CurveEditor/functionLayerTypes.ts
packages/ui/src/components/CurveEditor/functionMarks.tsx
packages/ui/src/components/CurveEditor/gestureTarget.ts
packages/ui/src/components/CurveEditor/hitTest.ts
packages/ui/src/components/CurveEditor/index.ts

<!-- done: 8 findings, files read: 10 -->
