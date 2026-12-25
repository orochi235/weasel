## A region drag can pass through a forbidden interval in a dynamic bound
- where: packages/ui/src/components/Slider/regionPlace.ts:59 (boundedReach)
- scenario: On a 0–100 track start a pair at 10 and 30. Give the first thumb a bounds callback returning [0, 20] while its partner is between 40 and 60 and [0, 100] elsewhere. The positive travel endpoint (80, 100) passes the check, so dragging through (30, 50) emits a first thumb value of 30 even though its bound there is 20.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/regionDrag.ts
- size: design
- cause: Endpoint checks assume the allowed shifts form one interval.
- confidence: sure

## Dragging a region can move its carried thumb off the step grid
- where: packages/ui/src/components/Slider/regionPlace.ts:145 (shiftedPair)
- scenario: On a log scale from 1 to 100 with step 1, drag the region between 2 and 5 until the first thumb lands at 3. The other thumb lands at 7.5 to preserve the track distance, while the public props promise that each thumb in a multi-thumb drag stays on the grid.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/types.ts
- size: design
- cause: Preserving a track span can conflict with quantizing both values.
- confidence: sure

## A shift-all drag bypasses individual thumb bounds
- where: packages/ui/src/components/Slider/thumbDragValues.ts:127 (shiftedValues)
- scenario: Enable allowShiftAll on a 0–100 slider with thumbs at 20 and 60 and give the first bounds [0, 30]. Shift-drag 20 value units right and the first thumb emits 40, although an ordinary drag or key step stops it at 30. The strict-stop branch also omits bounds.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/thumbDrags.ts
- size: design
- cause: Group placement receives values without their bounds.
- confidence: sure

## Shift-all can stop a full grid interval behind the nearest valid placement
- where: packages/ui/src/components/Slider/thumbDragValues.ts:131 (shiftedValues)
- scenario: On a 0–100 ordered slider with step 10 and thumbs at 2 and 7, shift-drag right by 34 value units. Both round to 40, so the search cuts back. Its first midpoint, a shift of 17, also puts both on 20 and discards the entire upper half, including a shift of 32 that lands at 30 and 40. The preview instead settles at 10 and 20.
- evidence: read
- severity: medium
- size: function
- cause: Pair spacing after rounding is not monotonic in the shift.
- confidence: sure

## A shift-all drag jumps to the opposite value limit at a ring seam
- where: packages/ui/src/components/Slider/thumbDrags.ts:82 (shiftAllRun)
- scenario: On a full ring with thumbFit="overhang", start with thumbs at 10 and 20 on a 0–100 span. Drag the first with Shift backward across the seam. Just before crossing, the lower thumb approaches 0. Just past it, the default midpoint reference measures the pointer near fraction 1 and the drag jumps the pair to the high end. The pair should stay pinned at its low limit during that continued backward motion.
- evidence: read
- severity: medium
- size: function
- cause: Open projection uses the track midpoint instead of following the pointer's turn.
- confidence: sure

## Coincident endpoint thumbs on a ring do not share their hit area
- where: packages/ui/src/components/Slider/thumbPile.ts:28 (thumbInPile)
- scenario: Put one thumb at min and one at max on a full ring with thumbFit="overhang". Both render at the seam and one covers the other. Clicking either side of the visible thumb only chooses the top thumb because their fraction difference is 1, even though their painted centers coincide.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/sliderGeometry.ts
- size: function
- cause: Pile detection measures linear fraction separation across a closed seam.
- confidence: sure

## A narrow curved band uses the fallback thickness when deciding a drop
- where: packages/ui/src/components/Slider/sliderGeometry.ts:90 (thicknessOf)
- scenario: Use a curved slider with trackHeight="0.0625rem", a 16px root font, no ticks and onRemoveThumb. The painted band is 1px, but its computed stroke width falls through to 7px. Releasing 6px off the centerline fails to drop the thumb even though it has cleared 1.5 band widths.
- evidence: read
- severity: low
- size: function
- cause: A valid computed stroke width is treated as missing.
- confidence: sure

## Gradient paint disappears when a short shape collapses the thumb span
- where: packages/ui/src/components/Slider/paintGradientCurve.tsx:41 (GradientCurve)
- scenario: Place a slider with the default inside fit and paintGradientTrack on a 12px path with a 14px thumb. The geometry collapses the value span to the middle but still draws the band, which extends past the span on both sides. The gradient renderer returns an empty SVG and drops both end colors.
- evidence: read
- severity: low
- size: function
- cause: A collapsed value span is treated as an empty band.
- confidence: sure

## A dynamic lower bound can make a thumb emit a value past the track maximum
- where: packages/ui/src/components/Slider/stops.ts:12 (resolveBounds)
- scenario: On a free 0–100 slider use a lower bound ten above the other thumb and an upper bound of 100. The other thumb can reach 95, making the callback return [105, 100]. Dragging the bounded thumb emits 105 even though the track stops at 100. There is no legal placement in that state, so the drag should avoid emitting an out-of-span value.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/thumbDragValues.ts, packages/ui/src/components/Slider/thumbKeys.ts
- size: design
- cause: An empty intersection becomes an inverted range whose lower endpoint wins in clamp.
- confidence: sure

## A translucent gradient gains stripes at the joins of its curved segments
- where: packages/ui/src/components/Slider/paintGradientCurve.tsx:50 (GradientCurve)
- scenario: Paint a curved track with a ramp returning the same rgba color at 50% opacity everywhere. Each segment extends half a pixel under the next, so in the overlap two strokes composite to 75% opacity over the band. A constant ramp should have uniform opacity, as on a straight track.
- evidence: read
- severity: low
- size: design
- cause: Separate translucent strokes overlap and composite at every join.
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

<!-- done: 10 findings, files read: 21 -->
