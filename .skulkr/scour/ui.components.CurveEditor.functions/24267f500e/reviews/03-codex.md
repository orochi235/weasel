## Clamping moves anchors pinned in both axes
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:77 (withAnchorMoved)
- scenario: In a 100 px high plot with y range [0.3, 0.8], a pinned-both endpoint at (0.2, 0.25) projects 10 px below the bottom edge. Press one pixel inside the plot directly above it, within the default 12 px reach, and drag upward. The later clamp writes y=0.3. Pinned-both should preserve both stored coordinates through a drag.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: clamping after restoring pinned coordinates
- confidence: sure

## Insertion and dragging enforce different bounds for overlapping x ranges
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:172 (withEmptyInsert)
- scenario: With plot x [0, 1], layer xClamp [0.5, 2], strict click-empty insertion, and a last anchor at x=0.999, click at x=0.9995 away from the last anchor in y. The gap adjustment accepts x=1.0005 outside the plot. Dragging the new anchor clamps it back to x=1 and erases part of the gap. Insertion and movement should share bounds and reject the insertion when the gap cannot fit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: gap checks ignore the plot boundary
- confidence: sure

## A vertical keyframe edit can switch which key wins at a shared time
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:143 (keyOnKey)
- scenario: At t=0.5 put values 0.2 and 0.8 in that order to author a jump. Focus the first diamond and press Up. The call to nudgedKey reinserts it after all keys with that time even though x did not change. Playback at the shared time now returns the edited value near 0.2 instead of 0.8. A value-only edit should preserve the ordering at that time. A pointer drag with unchanged time follows the same insertion rule.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/keyframeEdits.ts
- size: function
- cause: unconditional reinsertion after equal-time keys
- confidence: sure

## An unreachable snap time can mask a reachable snap time
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:92 (keyGesture)
- scenario: In a 100 px plot over [0, 1], use xClamp [0, 0.8], snapX [0.74, 0.81], and drag at x=0.78 with the default 6 px reach. The nearer stop at 0.81 wins and gets clamped to 0.8, which is not a configured stop. The eligible 0.74 stop is within reach and should win.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: snap search includes unreachable stops
- confidence: sure

## A short click-curve layer cannot add points when its stroke is hidden
- where: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:122 (onEmptyPointerDown)
- scenario: Mount a function layer with one point, addPointMode="click-curve", and curve={false}. An empty-plot click is ignored because curveTakesPresses also requires a visible stroke. The documented fallback for fewer than two points should accept the click even with the stroke hidden.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty-plot fallback depends on stroke visibility
- confidence: sure

## Curve insertion treats a valid gap as too crowded
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:121 (crowdedNeighbor)
- scenario: On a strict layer over x=[0, 1] with anchors at x=0 and x=1, press exactly on the curve at x=0.0015 in a wide plot where the press is outside the first anchor's hit radius. The new anchor would have at least the required 0.001 gap to both neighbors, but the gesture grabs the first anchor. Empty insertion accepts the same x and an existing anchor can be dragged there.
- evidence: read
- severity: low
- fix:
- size: line
- cause: crowding cutoff is twice the minimum gap
- confidence: sure

## A drag can invert anchor order after the layer bounds narrow
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:91 (withAnchorMoved)
- scenario: Keep a 1d layer's points at x=[0.2, 0.4, 0.8] and narrow xClamp to [0.5, 1] while leaving the displayed plot at [0, 1]. Drag the first visible anchor vertically. The neighbor constraint limits its x to 0.4, then the clamp writes 0.5 and moves it past the next anchor. With no admissible x the drag should preserve order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sequential clamping can override neighbor constraints
- confidence: sure

## Returning a keyframe to its press location can commit a different key
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:89 (keyGesture)
- scenario: In a 100 px plot over [0, 1], press two pixels right of a key at t=0.5, move away, then move back to the press pixel and release with snapping off. The final time is 0.52 because the move uses the absolute pointer coordinate. Returning to the press position should restore the original key. Even when pressed at the center, plot conversion can introduce the round-trip error documented in docs/TODO.md.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drag discards the key's position relative to the press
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
<!-- done: 8 findings, files read: 9 -->
