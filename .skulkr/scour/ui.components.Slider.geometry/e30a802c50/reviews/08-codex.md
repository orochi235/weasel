## Translucent curved gradients darken at every sample join
- where: packages/ui/src/components/Slider/paintGradientCurve.tsx:49 (GradientCurve)
- scenario: Paint a curved slider with a constant rgba color at 50% opacity. Each half-pixel overlap composites two strokes to 75% opacity, making the sample boundaries visible. A constant ramp should have constant opacity as it does on the straight track.
- evidence: read
- severity: low
- fix:
- size: design
- cause: translucent strokes composited over one another
- confidence: sure

## A region drag can jump across a forbidden part of its travel
- where: packages/ui/src/components/Slider/regionPlace.ts:59 (boundedReach)
- scenario: On a 0–100 track, start the pair at 10 and 30. Give the first thumb an upper bound of 20 when its partner is between 50 and 70, and 100 elsewhere. A drag to the right stops at the forbidden section if the pointer stays in it, but can jump across it because the far endpoint passes the bound check. The search promises the contiguous reach from the starting position.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: endpoint test assumes a monotone bounds predicate
- confidence: sure

## Region snapping can push a thumb past its bound at an endless end
- where: packages/ui/src/components/Slider/regionPlace.ts:144 (shiftedPair)
- scenario: Use a finite maximum of 90, a positive endless stop at 100, and thumbs at 60 and 80 with the second bounded above by 96 in internal value units. Drag the pair far enough right that its bounded reach puts the second at 96. The final clamp correctly stops at 96, but the return expression snaps it again to 100 because 96 is on the endless side of the midpoint. The thumb exceeds its bound and the resulting pair no longer keeps its track span.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint snapping after reach enforcement
- confidence: sure

## Shift-drag jumps in the opposite direction at an arc's unwrap boundary
- where: packages/ui/src/components/Slider/thumbDrags.ts:82 (shiftAllRun)
- scenario: On an almost complete circular slider, Shift-drag thumbs near the high end a little past that end and into the gap. The projection uses the default unwrap reference at the middle every time. As the pointer crosses the unwrap boundary, the raw fraction jumps from past the high end to before the low end, sending the thumbs to the opposite limit instead of leaving them against the high limit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: open projection uses a fixed unwrap reference
- confidence: sure

## Dragging from the outside half of an end thumb loses the grab offset
- where: packages/ui/src/components/Slider/thumbDrags.ts:43 (thumbRun)
- scenario: Press 5px to the left of a minimum thumb's center and move right by 4px on a straight slider. Both measurements clamp to zero, so the thumb stays still even though the pointer has moved inward. When the pointer passes the center, the thumb starts moving with the original offset lost. An off-center grab should preserve the 5px offset throughout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: grab offset computed from a clamped projection
- confidence: sure

## Thumbs sharing a circular seam do not share the hit area
- where: packages/ui/src/components/Slider/thumbPile.ts:28 (thumbInPile)
- scenario: Use a complete circular track with overhanging thumbs at min and max. The thumbs occupy the same screen position, but their fractions differ by one, so the pile contains only whichever thumb received the press. The thumb underneath cannot be chosen by pressing its side of the shared hit area.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/sliderGeometry.ts
- size: design
- cause: pile membership uses unwrapped fraction distance
- confidence: sure

## Shift-drag changes a thumb even when the group cannot move
- where: packages/ui/src/components/Slider/thumbDragValues.ts:127 (shiftedValues)
- scenario: Set step to 10 and use a magnetic stop at 35. With thumbs at 0 and 35, Shift-drag left. The thumb at 0 blocks all translation, so the clamped shift is zero, but gridValue still rounds 35 to 40. The blocked gesture should leave both thumbs in place.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: grid rounding applied to a zero-distance move
- confidence: sure

## Files read

packages/ui/src/components/Slider/paintGradientCurve.tsx
packages/ui/src/components/Slider/paintGradientTrack.module.css
packages/ui/src/components/Slider/paintGradientTrack.tsx
packages/ui/src/components/Slider/regionDrag.ts
packages/ui/src/components/Slider/regionPlace.ts
packages/ui/src/components/Slider/sliderDrags.ts
packages/ui/src/components/Slider/sliderGeometry.ts
packages/ui/src/components/Slider/sliderSlop.module.css
packages/ui/src/components/Slider/stackAlong.ts
packages/ui/src/components/Slider/staggerRows.ts
packages/ui/src/components/Slider/stops.ts
packages/ui/src/components/Slider/tagged.ts
packages/ui/src/components/Slider/testing/stubRect.ts
packages/ui/src/components/Slider/thumbDragValues.ts
packages/ui/src/components/Slider/thumbDrags.ts
packages/ui/src/components/Slider/thumbEvent.ts
packages/ui/src/components/Slider/thumbKey.ts
packages/ui/src/components/Slider/thumbKeys.ts
packages/ui/src/components/Slider/thumbParts.ts
packages/ui/src/components/Slider/thumbPile.ts
packages/ui/src/components/Slider/types.ts

<!-- done: 7 findings, files read: 21 -->
