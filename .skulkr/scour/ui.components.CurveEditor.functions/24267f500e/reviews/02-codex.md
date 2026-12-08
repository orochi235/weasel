## A fully pinned anchor can move when dragged outside the current plot range
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:77 (withAnchorMoved)
- scenario: Use pinned-both with a first anchor at x=0 and a plot showing x=[0.1,1]. On a 100 px plot the anchor is about 11 px outside the plot, within the default 12 px hit radius of an in-plot press at the same y. Press there and move the pointer. The drag copies the pinned coordinates, then clamps x to 0.1. Both coordinates should remain fixed.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx
- size: line
- cause: immovable anchors enter the drag path and their retained coordinates are clamped
- confidence: sure

## An ordered insertion can escape the layer's x clamp
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:152 (pressOnCurve)
- scenario: Set domain="1d", xClamp=[0,0.3], plot x=[0,1], and draw a horizontal segment from x=0.5 to x=1. Click at x=0.75 away from both handles. Insertion first clamps the press to 0.3, then clamps it to the clicked segment and inserts at 0.5. The edit should respect both bounds, which means this segment has no valid insertion point.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sequential clamps to disjoint intervals
- confidence: sure

## Strict empty-space insertion can create an anchor outside the plot
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:171 (withEmptyInsert)
- scenario: Set constrain="function", addPointMode="click-empty", plot x=[0,1], and xClamp=[0,2]. With an existing point at x=1, click on the right plot edge far above that anchor. The gap adjustment inserts at x=1.002 outside the plot. Insertion should honor the plot and layer limits together.
- evidence: read
- severity: low
- fix:
- size: line
- cause: gap adjustment rechecks only the layer bound
- confidence: sure

## Dragging an ordered anchor can put it past its neighbor at the plot edge
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:92 (withAnchorMoved)
- scenario: Draw a 1d curve with x coordinates [0.8,0.805,1.2] on a 200 px plot showing x=[0.81,1.2]. Press at the left edge at the first anchor's y, within the default snap radius, then drag vertically. The first anchor lands at 0.81, past its neighbor at 0.805. The 1d layer should preserve order when a neighbor falls just outside the visible range.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the final range clamp can override the neighbor bound
- confidence: sure

## The point limit blocks curve presses that would only grab an existing anchor
- where: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:105 (onPointerDown)
- scenario: Use a strict function curve with maxPoints=2, a 10,000 px wide plot, and two horizontal anchors at x=0 and x=1. Set the anchor snap radius to 4 px and press the line 10 px from the first anchor. The hit reaches pressOnCurve's path, which would grab the first anchor because the x distance is within the crowd threshold, but the layer rejects it before that check. The cap should stop inserts while allowing this grab.
- evidence: read
- severity: low
- fix:
- size: line
- cause: point-count guard runs before distinguishing insertion from a grab
- confidence: sure

## A key drag can snap to a time well outside the pointer's snap radius
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:92 (keyGesture)
- scenario: Set plot x=[0,100], width 100 px, xClamp=[20,80], snapX=[24], and a 6 px snap radius. Drag the pointer to x=5. It is 19 px from 24, but the layer measures from the clamped x=20 and lands at 24. The key should land on the lower bound at 20.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: snap distance is measured from the clamped coordinate
- confidence: sure

## An unreachable snap target masks an in-bounds snap target
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:92 (keyGesture)
- scenario: With plot x=[0,100], width 100 px, xClamp=[20,80], snapX=[19,24], and a 6 px snap radius, drag to x=20. The closer but unreachable time 19 wins and is clamped back to 20. The reachable time 24 is within the snap radius and should win.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: out-of-bounds times participate in snap selection
- confidence: sure

## A key dragged back to its press position can still move
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:89 (keyGesture)
- scenario: On a 100 px plot with x=[0,100], press 5 px to the right of a key at t=50, within its default hit radius. Drag away and back to the exact press position before releasing. The layer commits t=55 even though the pointer returned to its starting position. The same absolute-coordinate round trip can change a centered key by a rounding error, as described in docs/TODO.md.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drag uses absolute pointer coordinates and loses the original press offset
- confidence: sure

## Focus moves to a different key when a controlled consumer declines the reorder
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:148 (keyOnKey)
- scenario: Focus the first of two keys at t=4 and t=5, use step.x=2, and press ArrowRight. If the consumer declines the offered edit and keeps its controlled state, the key at t=4 stays first, but focus moves to the key at t=5 immediately. The next arrow now edits a different key. Focus should follow the original key only when the reorder is reflected in the rendered state.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: focus is updated from the proposed index before controlled state is accepted
- confidence: sure

## A value-only key edit can reorder keys that share a time
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:143 (keyOnKey)
- scenario: Snap a key onto another key's time, which the pointer path permits, then focus the first key at the shared time and press ArrowUp. nudgedKey calls moveKeyTo even with t unchanged, and moveKeyTo inserts after all equal times. The key and its incoming easing swap order with the other key, changing which value the curve enters and leaves at that time. A value-only edit should preserve key order.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/keyframeEdits.ts
- size: function
- cause: value-only changes use the same remove-and-reinsert path as time changes
- confidence: sure

## A drag can edit a different point after the controlled collection changes
- where: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:61 (dragAnchor)
- scenario: Start dragging the second of three anchors. While the gesture is live, the consumer supplies a new state that deletes the first anchor. The gesture runner reads that new state, but the captured index is still 1, so the next move edits the old third anchor. A keyframe drag has the same stale-index issue, and removing the last key during its drag can cause applyKeyframeDrag to insert a replacement on release. The layers should follow the original item or cancel when it can no longer be identified.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx, packages/ui/src/components/CurveEditor/keyframeEdits.ts
- size: design
- cause: gesture retains a positional index across upstream collection edits
- confidence: sure

## An invalid projected position wins the proximity test
- where: packages/ui/src/components/CurveEditor/hitTest.ts:28 (hitTestAnchor)
- scenario: A caller derives yRange from the minimum and maximum of a flat curve and supplies [3,3]. Projecting its anchors at y=3 divides zero by zero. The first anchor is reported as hit anywhere in the plot because NaN fails the distance rejection and becomes the initial best hit. The chord test at line 71 has the same problem with non-finite points. A non-finite projected distance should never claim a hit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rejection by greater-than alone lets NaN through
- confidence: sure

## Hiding the curve disables the documented initial anchor clicks
- where: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:122 (onEmptyPointerDown)
- scenario: Start an empty FunctionLayer with addPointMode="click-curve" and curve=false. Click the middle of the plot. Nothing is inserted because curveTakesPresses includes visibility, although AddPointMode documents empty-plot clicks with fewer than two anchors without qualifying that fallback by curve visibility.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CurveEditor/functionLayerTypes.ts
- size: line
- cause: the initial-anchor fallback shares the visible-curve hit guard
- confidence: sure

## A vertical arrow moves a function anchor sideways when its neighbors are close
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:190 (withAnchorNudged)
- scenario: Set constrain="function" on a plot with x=[0,1] and three strictly increasing x values [0.5,0.5002,0.501]. Focus the middle anchor and press ArrowUp. The requested x is unchanged, but the reduced-gap clamp forces it to the midpoint, approximately 0.5005. A y-only step should leave an already ordered x unchanged.
- evidence: read
- severity: low
- fix:
- size: function
- cause: keyboard edits reapply drag spacing to the untouched axis
- confidence: sure

## A vertical handle drag at a shared key time silently resets the handle's x fraction
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:62 (handleGesture)
- scenario: Snap two keys to the same time, with different values and a bezier easing on the later key. Select their segment and drag a handle vertically. withHandleAt overwrites that handle's x fraction with zero even though there is no horizontal span for interpreting the pointer. The altered x fraction changes the curve when the keys are later separated. The vertical drag should retain the previous x fraction, just as a flat segment retains its y fraction.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CurveEditor/keyframeEdits.ts
- size: line
- cause: zero time span uses a zero fraction in place of the stored x
- confidence: sure

## Files read

packages/ui/src/components/CurveEditor/anchorRules.ts
packages/ui/src/components/CurveEditor/createFunctionLayer.tsx
packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx
packages/ui/src/components/CurveEditor/functionAnchorEdits.ts
packages/ui/src/components/CurveEditor/functionCurve.ts
packages/ui/src/components/CurveEditor/functionLayerTypes.ts
packages/ui/src/components/CurveEditor/functionMarks.tsx
packages/ui/src/components/CurveEditor/hitTest.ts
packages/ui/src/components/CurveEditor/index.ts

<!-- done: 15 findings, files read: 9 -->
