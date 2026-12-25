## Curved gradient joins make translucent colors more opaque
- where: packages/ui/src/components/Slider/paintGradientCurve.tsx:50 (GradientCurve)
- scenario: Paint a curved slider with the same 50% alpha color at every sample. Each half-pixel overlap composites two strokes, producing 75% alpha at the joins instead of the requested uniform 50%. The solid extensions can similarly double-paint near the value span.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/paintGradientTrack.module.css
- size: design
- cause: overlapping translucent strokes
- confidence: sure

## Shift-drag bypasses each thumb's declared movement bounds
- where: packages/ui/src/components/Slider/thumbDragValues.ts:124 (shiftedValues)
- scenario: On a 0–100 slider with allowShiftAll and thumbs at 20 and 40, bound the first thumb to [0, 25]. Shift-drag right by 20 value units and the first thumb reaches 40, though its own drag and accessibility range stop at 25. Strict shift-drag also omits these bounds.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/thumbDrags.ts
- size: design
- cause: group placement omits thumb bounds
- confidence: sure

## An endless detent can pull a region thumb through its bound
- where: packages/ui/src/components/Slider/regionPlace.ts:143 (shiftedPair)
- scenario: Use an upper endless end on a 0–100 slider with step 10 and a region pair at 50 and 90. Give the upper thumb a maximum bound of 107, between the finite end and the synthetic 110 detent. Drag the region right to that bound. The shift is clamped to about 17 but the final endAt call still promotes 107 to the endless detent, committing infinity through the bound and increasing the region's displayed span.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endless snapping after reach clamp
- confidence: sure

## Curved drag measurements jump at the seam of a closed track
- where: packages/ui/src/components/Slider/thumbDrags.ts:84 (shiftAllRun)
- scenario: On a full ring with overhanging thumbs, start a Shift-drag near the maximum and move a few pixels across the join. Both measurements pick the turn nearest the middle, so the delta switches from a small forward move to nearly a full backward turn and sends the group toward the minimum. A single thumb drag uses the same discontinuous closed projection.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/sliderGeometry.ts
- size: function
- cause: projection discards the drag's current turn
- confidence: sure

## A thumb grabbed beyond a line's value span stalls when dragged farther outward
- where: packages/ui/src/components/Slider/thumbDrags.ts:43 (thumbRun)
- scenario: On an overhang slider with a 200px span, put a wide thumb at value 5 on a 0–100 scale and grab its left edge just outside the minimum. Drag farther left. Both clamped projections stay at zero, so the early return leaves the thumb at 5 and it cannot reach the minimum by that motion.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: grab offset and motion use clamped projections
- confidence: sure

## Shift-drag changes off-grid thumbs when the group has no room to move
- where: packages/ui/src/components/Slider/thumbDragValues.ts:127 (shiftedValues)
- scenario: On a 0–100 track with step 10, a magnetic stop at 27 and thumbs at 27 and 100, Shift-drag right. The end thumb clamps the group displacement to zero, yet the first thumb rounds to 30. The group should stay where it started when it cannot travel in the requested direction.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: grid applied to a zero displacement
- confidence: sure

## Ordered shift-drag skips valid placements between rejected grid positions
- where: packages/ui/src/components/Slider/thumbDragValues.ts:131 (shiftedValues)
- scenario: On an ordered linear 0–100 slider with step 10 and thumbs at 14 and 16, Shift-drag right by 17 units. A shift of 10 lands at [20, 30] and preserves order. The requested shift rounds to [30, 30] and the first bisection probe at 8.5 rounds to [20, 20], so the search rejects the whole upper interval and returns [10, 20] near the starting point.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bisection assumes monotonic grid feasibility
- confidence: sure

## Thin curved tracks specified in relative units use the default drop distance
- where: packages/ui/src/components/Slider/sliderGeometry.ts:90 (thicknessOf)
- scenario: Use a curved slider without visible stops and set trackHeight to 0.05rem with a 16px root font. The 0.8px computed stroke width is rejected and the drag uses 7px for its thickness, so a release five pixels off the line does not invoke removal even though it clears the configured track.
- evidence: read
- severity: low
- fix:
- size: function
- cause: valid computed stroke widths treated as unstyled
- confidence: sure

## A curved track loses its gradient when inside thumb fitting collapses the value span
- where: packages/ui/src/components/Slider/paintGradientCurve.tsx:41 (GradientCurve)
- scenario: Fit a 24px thumb inside a 20px arc and use paintGradientTrack with a constant red ramp. Geometry collapses the thumb's value span to the midpoint, but the band remains 20px long. The painter returns an empty SVG and leaves the whole band unpainted instead of carrying the red end color across it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: collapsed value span skips all band paint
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

<!-- done: 9 findings, files read: 21 -->
