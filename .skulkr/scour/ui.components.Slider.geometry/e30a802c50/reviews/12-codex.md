## A curved gradient leaves gaps and bright overlaps at sharp corners
- where: packages/ui/src/components/Slider/paintGradientCurve.tsx:84 (spannedBand)
- scenario: Paint an L-shaped Along path with equal-length legs and a sample at its midpoint. The two independently stroked ramps end and start at the elbow with butt caps. Their inner corners overlap and their outer corners leave part of the underlying joined band uncovered. A constant translucent ramp should cover the same joined elbow at the same opacity as the rest of the band.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/paintGradientCurve.tsx, packages/ui/src/components/Slider/paintGradientTrack.module.css
- size: design
- cause: separate butt-capped strokes at a tangent discontinuity
- confidence: sure

## A split path can paint the wrong color at the start of its next subpath
- where: packages/ui/src/components/Slider/paintGradientCurve.tsx:86 (spannedBand)
- scenario: Paint an Along path with two equal horizontal segments from x=0 to 50 and x=150 to 200, with a gradient sample at fraction 0.5. The second ramp's SVG path starts at x=150, but its gradient starts at x=50 because run.at(0.5) returns the station before the pen lift. At the start of the second subpath it already shows two thirds of the blend toward the final color instead of the midpoint sample color.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/paintGradientCurve.tsx
- size: function
- cause: chord endpoints ignore which side of a pen lift the stroke uses
- confidence: sure

## A bare-track press on a ring can move the farther thumb
- where: packages/ui/src/components/Slider/sliderDrags.ts:77 (trackRun)
- scenario: On a full ring with thumbFit overhang and trackClick move-nearest, put the thumbs at fractions 0.95 and 0.35 and press the bare band at 0.05. The press is 0.10 turns from the first thumb and 0.30 from the second, but the code compares 0.90 to 0.30 and moves the second thumb.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/sliderDrags.ts
- size: line
- cause: linear distance on a closed track
- confidence: sure

## A logarithmic region jumps back to its start when it meets the ordered spacing limit
- where: packages/ui/src/components/Slider/regionPlace.ts:192 (shiftedPair)
- scenario: On a log slider from 1 to 1000 with no step, ordered thumbs at 10 and 12 can move left together at constant ratio 1.2 until their value gap approaches the required 0.999. Drag until the requested values are 3 and 3.6. The request fails and the only nearer-side fallback at the low track end also fails the gap. The pair jumps back to 10 and 12 instead of stopping near 4.995 and 5.994, the closest legal placement.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/regionPlace.ts
- size: function
- cause: fallback candidates omit the ordered gap boundary
- confidence: sure

## Region drags can cross a neighbor that moves during the gesture
- where: packages/ui/src/components/Slider/regionDrag.ts:23 (regionRun)
- scenario: Start dragging the region between identified ordered thumbs at 20 and 40 with an outer neighbor at 80. While the drag is open, have an external control move that neighbor to 50. Drag the pair to 40 and 60. The edit writes those two values into the current list, leaving 40, 60, 50, because the limit was captured when the neighbor was at 80.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/regionDrag.ts, packages/ui/src/components/Slider/sliderDrags.ts
- size: function
- cause: press-time neighbor limits paired with live edit writes
- confidence: sure

## A region can jump back to its start at a temporary restriction in a dynamic bound
- where: packages/ui/src/components/Slider/regionPlace.ts:61 (boundedReach)
- scenario: Use the dynamic-bound example from placeTogether.test.ts, with thumbs at 10 and 30 and a first-thumb ceiling of 20 while the second is in [40, 60]. With no step, drag toward 30 and 50. The first thumb could reach 20 paired with 40, but the bound search sees that the far track endpoint is legal again and returns that endpoint. The endpoint is beyond the request and is discarded, leaving the pair at 10 and 30.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/regionPlace.ts
- size: design
- cause: endpoint search skips an intervening forbidden interval
- confidence: sure

## A shift-drag never marks its grabbed thumb active
- where: packages/ui/src/components/Slider/sliderDrags.ts:111 (sliderDrags)
- scenario: Give the slider allowShiftAll and a custom thumb renderer that uses its documented active flag to highlight the grabbed handle. Drag it normally and it highlights. Shift-drag the same handle and the group moves, but the grabbed handle stays inactive throughout because the successful shift-all path bypasses hold.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/thumbDrags.ts, packages/ui/src/components/Slider/sliderDrags.ts
- size: function
- cause: group drag bypasses held-thumb state
- confidence: sure

## Curved thumb removal can trigger before the pointer clears customized ticks
- where: packages/ui/src/components/Slider/sliderGeometry.ts:99 (reachOf)
- scenario: Set a curved slider's documented --rp-tick-length to 3rem with a 16px root font and give the band a 7px trackHeight. Its ticks are 48px tall, but geometry falls back to 14px for their length. Releasing 22px off the centerline can remove a thumb while the pointer is still on the 48px tick, instead of requiring the 72px drop distance used for a 48px tick specified in px.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/sliderGeometry.ts
- size: function
- cause: drop geometry reads only literal px custom properties
- confidence: sure

## A one-segment gradient on a full ring has a degenerate gradient axis
- where: packages/ui/src/components/Slider/paintGradientCurve.tsx:86 (spannedBand)
- scenario: Paint a full ring with thumbFit overhang, samples set to 1, and a ramp from black to white. Its only SVG gradient is defined by the chord from fraction 0 to fraction 1. Both stations are the seam, so the axis collapses instead of distributing the ramp around the ring.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/paintGradientCurve.tsx
- size: function
- cause: one chord used for a full turn
- confidence: sure

## A thumb pile near the middle of a ring is mistaken for a pile at the seam
- where: packages/ui/src/components/Slider/thumbPile.ts:36 (thumbInPile)
- scenario: Put ordered thumbs at fractions 0.499 and 0.501 on an overhanging ring with a 200px circumference. The thumbs count as one pile because they are 0.4px apart. The sort reverses them because they straddle 0.5, so pressing the forward half grabs the lower thumb and pressing the backward half grabs the higher one. Each can immediately be blocked by the other in the direction the user picked.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/thumbPile.ts
- size: function
- cause: midpoint test used without first detecting seam wrapping
- confidence: sure

## Files read

packages/ui/src/components/Slider/paintGradientCurve.tsx
packages/ui/src/components/Slider/paintGradientTrack.module.css
packages/ui/src/components/Slider/paintGradientTrack.tsx
packages/ui/src/components/Slider/placeTogether.ts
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

<!-- done: 10 findings, files read: 22 -->
