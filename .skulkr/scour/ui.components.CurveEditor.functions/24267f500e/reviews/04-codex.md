## Dragging a pinned-both endpoint can change its coordinates
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:77 (withAnchorMoved)
- scenario: Show a pinned-both endpoint initialized at x=0.2 with xClamp=[0.3, 1] and a plot wide enough to show it. Press and move on the endpoint → the drag copies its coordinates and then clamps x to 0.3, although the endpoint permits movement on neither axis.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx
- size: function
- cause: pinned-both endpoints enter the drag path and fall through to clamping
- confidence: sure

## Empty-space insertion and dragging disagree on the allowed x range
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:55 (insertPoint)
- scenario: With a plot x range of [0, 1] and xClamp=[0.4, 2], a strict click-empty layer can receive a click at the right edge above an existing x=1 anchor. It inserts at x=1.0016 after enforcing the anchor gap. Dragging that point clamps it to x=1, producing duplicate x values. Both edits should respect the common plot and layer bounds and preserve the separation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: insertion and movement apply bounds and spacing in different orders
- confidence: sure

## Insertion on an ordered curve can escape the layer's x clamp
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:147 (pressOnCurve)
- scenario: With xClamp=[0, 0.3], an ordered linear curve has an existing visible segment between x=0.5 and x=0.9, for example after narrowing the clamp. Press its middle → the layer clamps the new x to 0.3, then sets it back to 0.5 and inserts a second anchor there in 1D mode. A segment outside the allowed interval has no valid insertion position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: segment clamp overrides the layer clamp
- confidence: sure

## The point limit also blocks curve presses that only grab an existing anchor
- where: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:104 (onPointerDown)
- scenario: On a strict curve spanning x=[0, 1] in a 1000px-wide plot, put an unlocked anchor on a steep segment and press the segment at x=0.499 next to the anchor at x=0.5, over 12px away vertically. At maxPoints the press does nothing, although crowdedNeighbor would grab that existing anchor with no change in count.
- evidence: read
- severity: low
- fix:
- size: line
- cause: limit checked before deciding whether the press inserts
- confidence: sure

## Dragging from the edge of a mark makes it jump to the pointer
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:89 (keyGesture)
- scenario: Press 7 plot pixels to the right of a key's center, inside its 8px hit radius, then move straight up by a pixel with no snap targets. The key's time jumps by 7px of model time on the first move even though the pointer moved only vertically. Function anchors and Bézier handles also use the absolute pointer position on move, so they lose the grab offset too.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx
- size: function
- cause: gesture substitutes absolute pointer coordinates for displacement from the press
- confidence: sure

## An out-of-bounds snap stop can mask a reachable stop
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:92 (keyGesture)
- scenario: Drag to time 99 with xClamp=[0, 100], snapX=[95, 101], and a snap reach of 6 model units. Time becomes 100 because 101 wins attraction and is then clamped. The reachable stop at 95 is within the radius and should win among legal stops.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: snap candidates are ranked without checking the key's time bounds
- confidence: sure

## A hidden curve suppresses the documented first-point insertion
- where: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:122 (onEmptyPointerDown)
- scenario: Use curve=false, addPointMode='click-curve' and an empty array. A click in the plot does nothing, even though AddPointMode documents empty-plot insertion while fewer than two anchors exist. The layer should honor that fallback or the option contract should state the visibility condition.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CurveEditor/functionLayerTypes.ts
- size: line
- cause: the empty-plot fallback uses the visible-stroke hit-testing flag
- confidence: sure

## Nonfinite projected geometry can win hit testing anywhere in the plot
- where: packages/ui/src/components/CurveEditor/hitTest.ts:28 (hitTestAnchor), packages/ui/src/components/CurveEditor/hitTest.ts:71 (hitTestCurve)
- scenario: A caller fits a plot to a constant-valued series and passes yRange=[5, 5]. An anchor at y=5 projects to NaN. Its squared distance passes the greater-than rejection and can become the first best hit, after which even finite distances cannot dislodge it. Sampled chords have the same problem. An unmeasurable mark or chord should not claim a pointer press.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: rejection predicate admits NaN distances
- confidence: sure

## An open-ended x clamp makes strict point insertion unusable
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:51 (anchorGap)
- scenario: Use constrain='function', a finite plot spanning x=[0, 1], and xClamp=[0, Infinity] to set just a lower bound. Between x=0 and x=1, an empty-space click at x=0.5 is rejected because the required gap is infinite. A curve press anywhere between them treats the first anchor as crowded. A vertical arrow nudge also computes 0 times Infinity for the horizontal step and can write NaN to an interior anchor.
- evidence: read
- severity: low
- fix:
- size: function
- cause: spacing and keyboard steps use the raw unbounded clamp span
- confidence: sure

## A key removed during a drag can reappear on release
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:86 (keyGesture)
- scenario: Start dragging the last key of a two-key controlled layer, then have the consumer remove that key while the pointer is down. The next pointer move writes a drag for the now-missing index. settleDrag applies it through moveKeyTo, which spreads the missing entry and inserts a new key with the drag's time and value. If the array was re-sorted instead, the same gesture can overwrite a different key. An edit should stay attached to its original key or terminate when the target disappears.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/keyframeEdits.ts
- size: design
- cause: the gesture retains a positional index across controlled key changes
- confidence: sure

## A vertical anchor nudge can change x on a constrained curve
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:190 (withAnchorNudged)
- scenario: Show a strict curve with x coordinates [0, 0.0005, 0.004, 1], such as a curve with closely spaced anchors loaded from existing state. Focus the second anchor and press ArrowUp. The requested x stays 0.0005, but the shared drag clamp moves it to 0.001 while adjusting y. A y-only keyboard edit should keep the anchor's existing x.
- evidence: read
- severity: low
- fix:
- size: function
- cause: keyboard movement clamps both axes even for a one-axis command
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

<!-- done: 11 findings, files read: 9 -->
