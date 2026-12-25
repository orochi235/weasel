## Grabbing a bezier handle off center makes it jump
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:114 (handleGesture)
- scenario: Press several pixels to the right of a selected bezier handle within its hit radius and drag one pixel right. The first move sets the control point to the absolute pointer position, applying the original offset as well as the one-pixel move. The handle should travel one pixel, as a key does.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx
- size: function
- cause: absolute pointer position passed to withHandleAt
- confidence: sure

## A 1D curve press can insert a duplicate x at a segment endpoint
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:132 (crowdedNeighbor)
- scenario: Set domain to '1d', use linear interpolation and draw a steep segment from plot (50,90) to (60,10). Click at (49,50), inside the curve radius and outside both anchor radii. The press clamps x to the left endpoint and inserts there because the non-strict gap is zero and the crowding comparison is strictly less than zero. The press should grab the existing neighbor per the crowding rule.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts
- size: line
- cause: zero gap excludes exact equality
- confidence: sure

## Returning a key drag to its press can still retime the key
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:143 (keyGesture)
- scenario: In a 1000 ms range on a 500 px plot, configure snapX [500] and grab a key at 495 ms. Move away and return to the exact press position before release. The default 6 px snap attracts the key to 500 ms, although returning to the press should restore the starting key position.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx
- size: function
- cause: snap reapplied to the original time at the press
- confidence: sure

## A drag can resume on a different item after its target was removed
- where: packages/ui/src/components/CurveEditor/gestureTarget.ts:7 (trackedIndex)
- scenario: In the controlled drag sequence exercised by layerDragTracking.test.ts, remove the dragged middle anchor or key and let a move observe the shorter list. Insert a new item into that slot before the next move. The restored list length re-enables the index fallback and the gesture edits the replacement. Once the gesture observes the target is gone, subsequent moves and commit should leave the replacement alone.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx, packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx
- size: function
- cause: tracking never records a lost target
- confidence: sure

## Empty-space insertion can create an anchor outside the plot when the layer range is offscreen
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:188 (withEmptyInsert)
- scenario: Pan a function layer with xClamp [0, 0.3] to an x range of [0.5, 1]. With click-empty and the default unconstrained domain, clicking at x=0.7 inserts at x=0.3. The plot and layer have no common x, so the click should create nothing.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts
- size: function
- cause: sequential clamps with no intersection check
- confidence: sure

## Moving a pinned-x endpoint can reverse an ordered pair after the layer bounds change
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:93 (withAnchorMoved)
- scenario: Start dragging the first anchor of a strict pinned-x curve with x values [0, 0.3, 1]. While dragging, update xClamp to [0.4, 1], as the live-bound routing supports. The next move jumps the endpoint to 0.4, making the x values descend from the first point to its neighbor. As with an ordered interior anchor with no legal room, the endpoint should preserve its current x until there is room.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts
- size: function
- cause: pinned endpoint placement bypasses neighbor bounds
- confidence: sure

## A strict curve can add two anchors with the same x in a collapsed plot range
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:188 (withEmptyInsert)
- scenario: With constrain='function', one anchor at x=0.5, and a plot whose x range has collapsed to [0.5, 0.5], click away from the anchor while the click-curve bootstrap is active. The click inserts another anchor at x=0.5 because the range-dependent gap is zero. There is no room for a second distinct x, so the insertion should be rejected.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts
- size: function
- cause: strict separation relies on positive range width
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
<!-- done: 7 findings, files read: 10 -->
