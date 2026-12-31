## Keyframe gestures lose a target that survived an insertion and was then copied
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:68 (keyTracker)
- scenario: Start dragging the second of three id-less keys. The owner inserts a key before it while retaining the existing objects. Move the pointer so the preview follows the original key to index 2 and records a count of four. The owner then copies all four keys. The preview can still resolve the drag at index 2 using the updated drag metadata, but the gesture resolves from the original index and count of three, so the next move or release discards the drag. The fallback should use the last known slot and count.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tracking fallback is fixed at press
- confidence: sure

## A declined key nudge can shift focus on an unrelated update
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:118 (settleFocus)
- scenario: Focus the first of two keys with the second already selected and nudge far enough to propose a swap. An owner that declines the edit leaves both marks where they were, so the focus request stays pending. Keep focus on the first mark and zoom the plot. The second mark is still selected and the SVG coordinates changed, so the pending request focuses the second key even though the first never moved in model space.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: acceptance inferred from selection and screen coordinates
- confidence: sure

## Pending keyframe focus retains a detached SVG mark after unmount
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:139 (FocusFollow)
- scenario: Decline a reordering nudge while its source mark stays focused, then unmount the editor or navigate away. The module-level focus request retains the old mark until another keyframe layer renders or proposes a nudge. Unmount should release the pending reference when the mark leaves.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pending DOM reference has no unmount cleanup
- confidence: sure

## An anchor drag can resume on a different point after its target disappears
- where: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:61 (dragAnchor)
- scenario: Drag the middle of three anchors without ids. The owner removes it and the next pointer move clears the active index. The owner then inserts a new point, restoring the count to three. The next pointer move falls back to the old slot and moves the new occupant using the deleted anchor's starting coordinates. The drag should end when a move first finds its target missing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: a missing target leaves the gesture eligible for positional fallback
- confidence: sure

## A vertical anchor drag can change the anchor's x coordinate
- where: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:63 (dragAnchor)
- scenario: Render an ordered strict curve with x values 0, 0.0005 and 1 on a unit plot. Focus the middle anchor and nudge vertically to keep x at 0.0005. Drag the same anchor straight up and the drag clamps x to 0.001 even with zero horizontal travel. Vertical drag and vertical nudge should both preserve the other axis.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts
- size: function
- cause: each drag frame reapplies constraints to untouched axes
- confidence: sure

## Narrowing xClamp lets a strict curve acquire a vertical segment
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:96 (orderedX)
- scenario: Start with strict anchors at (0.5, 0.2) and (0.8, 0.8), and narrow the layer's xClamp to [0, 0.5] while leaving the plot unchanged. Drag the last anchor toward the clamp. Its left neighbor and upper bound both give x = 0.5, so epsilon goes to zero and the move places both anchors at that x. A strict curve should retain the dragged anchor's x when there is no legal x distinct from its neighbor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero available gap is treated as permission to share x
- confidence: sure

## A blocked nearest curve segment can mask a nearby insertable segment
- where: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:112 (hitTest)
- scenario: On a 1000 px unit-width plot, draw a linear 1d curve with anchors at x = 0.3, 0.4 and 0.5 at the same y. Lock and hide the middle anchor and set xClamp to [0.405, 1]. A press directly on the line at x = 0.399 picks the first segment, which cannot accept an insertion. The next segment is one pixel away, within the default hit radius, and accepts an anchor at x = 0.405. The hit test rejects the press instead of considering that segment.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CurveEditor/functionCurve.ts, packages/ui/src/components/CurveEditor/hitTest.ts
- size: function
- cause: eligibility is checked only after the nearest segment wins
- confidence: sure

## A held Bézier handle can overwrite a replacement easing that has no handles
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:156 (handleGesture)
- scenario: Begin dragging a handle on a key with a stable id. Before release, the owner changes that key's easing to undefined, which has no Bézier handles. A further pointer move still finds the key by id and rebuilds the handle preview from the old controls. Release writes a Bézier easing over the owner's replacement. The gesture should stop editing when the handle disappears.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the gesture validates key identity without validating handle availability
- confidence: sure

## A declined nudge onto an identical key can immediately focus that key
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:125 (settleFocus)
- scenario: Use three keys at t = 100, 200 and 300 with equal values and an x step of 200. Focus the first and press Right. The proposed key crosses the middle key and lands after the existing key at 300, so its proposed index is 2. If the owner declines and rerenders the original state, the unchanged last mark already occupies the proposed screen position. The placement check focuses it even though the nudge was declined. Focus should stay on the first key.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a matching position alone counts as edit acceptance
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

<!-- done: 9 findings, files read: 10 -->
