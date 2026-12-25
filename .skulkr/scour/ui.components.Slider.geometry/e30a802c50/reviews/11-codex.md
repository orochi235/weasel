## A region drag can bypass both dynamic thumb bounds
- where: packages/ui/src/components/Slider/regionPlace.ts:59 (boundedReach)
- scenario: In a 0–100 slider, start a region at [20,40] and give its first thumb a dynamic upper bound of 25 when the other thumb is between 45 and 55, and 100 otherwise. The maximal right shift fits, so the search accepts the entire interval. A shift of 10 then publishes [30,50], although the first thumb's bound is 25 at that position.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/regionDrag.ts
- size: function
- cause: endpoint checks assume the feasible shifts form an interval
- confidence: sure

## A region stopped by its neighbor can land both thumbs off the step grid
- where: packages/ui/src/components/Slider/regionPlace.ts:142 (shiftedPair)
- scenario: With range 0–100, step 10 and ordered thumbs [20,40,75], drag the region between the first two rightward into the third. The second thumb's limit is 65. Grid placement can propose [50,70], then the shared shift gets clamped to produce [45,65]. The reachable grid placement [40,60] would preserve the span and the step grid.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/regionPlace.ts
- size: function
- cause: snapping precedes clamping the shared shift
- confidence: sure

## Translucent gradients show seams along curved tracks
- where: packages/ui/src/components/Slider/paintGradientCurve.tsx:51 (GradientCurve)
- scenario: Paint a curved track with a constant rgba(255,0,0,0.5) gradient. Each sample's final half pixel is drawn twice, so the overlap composites to a higher opacity than the surrounding band. The same constant gradient on a straight track has uniform opacity.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/paintGradientCurve.tsx
- size: design
- cause: translucent stroke segments are composited in the overlap
- confidence: sure

## An off-center thumb grab can make the track end unreachable
- where: packages/ui/src/components/Slider/thumbDrags.ts:43 (thumbRun)
- scenario: On a 0–100 horizontal slider with a 100px value span, grab the thumb centered at 50 five pixels toward its maximum. Drag right past the rail. The clamped pointer fraction never exceeds 1, so adding the -0.05 grab offset limits the thumb to 95. The offset should apply to the pointer before its resulting thumb position is clamped.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/thumbDrags.ts
- size: function
- cause: pointer projection is clamped before the grab offset is applied
- confidence: sure

## Shift-drag moves thumbs outside their declared bounds
- where: packages/ui/src/components/Slider/thumbDragValues.ts:124 (shiftedValues)
- scenario: Enable allowShiftAll on a 0–100 slider with thumbs at 20 and 60 and give the first thumb bounds [10,30]. Shift-drag 20% of the track to the right. The first thumb moves to 40 despite its upper bound of 30. The same bound limits an ordinary thumb drag and a region drag.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/thumbDrags.ts, packages/ui/src/components/Slider/regionPlace.ts
- size: design
- cause: group movement receives values without per-thumb bounds
- confidence: sure

## A strict region drag can change the region's width
- where: packages/ui/src/components/Slider/regionDrag.ts:43 (regionRun)
- scenario: Use a linear 0–100 track with strict stops [0,20,60,100] and draw a draggable region between thumbs at 0 and 20. Cross one stop with the pointer. The thumbs move to 20 and 60, doubling the width even though regionDrag promises to keep the span.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/types.ts
- size: design
- cause: strict region movement advances stop indices on an uneven grid
- confidence: sure

## Coincident end thumbs on a ring do not share a hit area
- where: packages/ui/src/components/Slider/thumbPile.ts:29 (thumbInPile)
- scenario: On a full circle with thumbFit set to overhang, put one thumb at min and another at max. They render at the same point, but their fractions differ by one. The pile check excludes the thumb underneath, so pressing either side of the visible thumb always picks the topmost one.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/sliderGeometry.ts
- size: function
- cause: pile distance uses unwrapped fractions on a closed track
- confidence: sure

## Shift-drag jumps when the pointer passes the opposite side of a ring
- where: packages/ui/src/components/Slider/thumbDrags.ts:82 (shiftAllRun)
- scenario: Use a full circle with thumbFit set to overhang and Shift-drag thumbs at fractions 0.1 and 0.8 across the seam toward increasing fractions. As the pointer passes from just below 1 to just above 0, the measured shift changes from about +0.2 to about -0.8, jumping the group from the upper limit to the lower limit.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/sliderGeometry.ts
- size: function
- cause: each move unwraps the pointer against the default midpoint
- confidence: sure

## A region can collapse when both thumbs enter the endless end
- where: packages/ui/src/components/Slider/regionPlace.ts:144 (shiftedPair)
- scenario: Use a linear slider with finite maximum 100, step 10 and an endless upper stop at 110 on the internal scale. Start a region at [90,95] and drag right by 15 value units. The second thumb lands at the endless stop, and the first thumb's translated position of 105 is independently promoted to that same stop. Both edits report infinity and the region loses its width.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/regionPlace.ts
- size: function
- cause: the carried thumb is snapped again after computing the shared shift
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
