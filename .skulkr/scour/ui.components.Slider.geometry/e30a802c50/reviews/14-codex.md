## A region drag can jump past the pointer when its magnetic landing is blocked
- where: packages/ui/src/components/Slider/regionPlace.ts:188 (shiftedPair)
- scenario: On a 0–100 slider 200 px wide, start a region at [20, 40] with the upper thumb bounded at 44 and a magnetic stop at 45. Drag the pair +3 units. The stop pulls the upper thumb to 45, which the bound rejects. The fallback includes the bound at 44 because it lies within the rejected magnetic shift, and omits the valid unsnapped move to [23, 43]. The region moves to [24, 44], ahead of the pointer.
- evidence: read
- severity: medium
- size: function
- cause: the rejected magnetic landing sets fallback reach and displaces the unsnapped candidate
- confidence: sure


## A region leaves its current magnetic stop while the pointer is still within snap distance
- where: packages/ui/src/components/Slider/placeTogether.ts:21 (placeTogether)
- scenario: On a 200 px value span from 0 to 100, use step 2, magnetic stop 40 and thumbs at [20, 40]. Drag their region +3 units with the default 8 px pull. The upper thumb's current stop is 6 px from the requested position, so the magnetic landing is [20, 40] with zero shift. The search rejects it and takes the +2 grid landing, moving the upper thumb to 42 while the stop still pulls.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/regionPlace.ts
- size: function
- cause: a zero-displacement magnetic landing is treated as a failed candidate
- confidence: sure

## A continuous ordered region jumps back to its start when its thumbs reach their minimum gap
- where: packages/ui/src/components/Slider/regionPlace.ts:192 (shiftedPair)
- scenario: Use a log scale from 1 to 1000 with ordered thumbs at 20 and 22 and no step or stops. Drag their region toward the low end. The region can shrink its value gap to 0.999 while preserving its track width, at approximately [9.99, 10.989]. Further travel makes the gap illegal. The search tries the pointer and the track edges, finds neither legal in that direction, and returns [20, 22] instead of stopping at the minimum gap.
- evidence: read
- severity: medium
- size: function
- cause: the minimum gap is checked without producing a landing at its boundary
- confidence: sure

## A region drag can cross a neighbor that the caller moves during the drag
- where: packages/ui/src/components/Slider/regionDrag.ts:24 (regionRun)
- scenario: Start dragging the first interior region of an ordered slider with identified thumbs A=10, B=30 and C=80. While the edit is open, an external update changes C to 40. Continue dragging the region +20. Its press-time limits still allow B=50, and the edit writes A and B into the current list, emitting [30, 50, 40]. The pair should stay below the current C.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/sliderDrags.ts
- size: function
- cause: group placement checks press-time neighbors while merging into the current list
- confidence: sure

## Shift-all can skip the nearest legal placement at a step midpoint
- where: packages/ui/src/components/Slider/thumbDragValues.ts:155 (roundingPoints)
- scenario: On a 0–80 slider with step 10 and allowShiftAll, start with free thumbs [23, 40] and cap the second at 40. Shift both +5. The exact request rounds to [30, 50] and fails the bound check. Just below +5, [30, 40] is legal, but the midpoint at +5 is excluded from the walk, which next tries below +2 and can emit [20, 40], moving the first thumb backward.
- evidence: read
- severity: medium
- size: function
- cause: a rounding boundary at the request is excluded from the fallback walk
- confidence: sure

## Move-nearest can select the farther thumb across a ring seam
- where: packages/ui/src/components/Slider/sliderDrags.ts:77 (trackRun)
- scenario: On a full-ring slider with thumbFit overhang and trackClick move-nearest, place thumbs at fractions .20 and .99. On a ring wide enough to press the bare band at .03 outside both hit areas, the .99 thumb is .04 turns away across the seam, but the absolute fractional difference picks the .20 thumb, .17 turns away.
- evidence: read
- severity: medium
- size: line
- cause: linear distance on a closed track
- confidence: sure

## A one-segment gradient on a full ring loses its ramp
- where: packages/ui/src/components/Slider/paintGradientCurve.tsx:84 (spannedBand)
- scenario: Paint a whole-ring slider with thumbFit overhang, samples 1 and a ramp from red to blue. The only SVG gradient is defined by the chord from the seam back to itself. Its vector has zero length or consists of trigonometric roundoff, so it cannot show the sampled progression around the ring.
- evidence: read
- severity: low
- size: function
- cause: a closed stretch is treated as a chord with distinct endpoints
- confidence: sure

## Curved thumb removal ignores tick lengths expressed in relative CSS units
- where: packages/ui/src/components/Slider/sliderGeometry.ts:99 (reachOf)
- scenario: Set the curved slider's tick length to 2rem in a theme with a 16 px root font and leave the band height at its default. The ticks render 32 px long and the band 16 px thick. When a thumb is released 30 px off the centerline, reachOf falls back to 14 px for the ticks, so the 24 px removal threshold is crossed. Using the rendered tick length gives a 48 px threshold and keeps the thumb.
- evidence: read
- severity: medium
- size: function
- cause: tick reach reads the raw custom property with a pixels-only parser
- confidence: sure

## A fine step can make a bounded group drag block the UI
- where: packages/ui/src/components/Slider/regionPlace.ts:145 (gridWalk)
- scenario: Use an editor for millisecond offsets within a day, with span 0–86,400,000 and step 1. Start a region at [1000, 2000] with its second thumb capped at 3000, then drag the region to mid-track. The region scans about 43 million individual grid placements on that pointer event before it reaches the cap. Shift-all has the same behavior through roundingPoints. A simple fixed bound should cap the search before grid enumeration.
- evidence: read
- severity: high
- fix: packages/ui/src/components/Slider/thumbDragValues.ts
- size: design
- cause: the search starts at the unbounded request and visits every rejected step
- confidence: sure

## A dragged thumb on an endless slider can report a value below its bound
- where: packages/ui/src/components/Slider/thumbDragValues.ts:36 (draggedValue)
- scenario: Give a 0–100 slider step 10, endless max and a thumb at Infinity whose bounds are [102, Infinity]. Infinity is its only allowed resting value. Drag it toward 90. The value picked by the pointer is clamped to 102 inside the gap between 100 and the infinity stop at 110, then Slider converts 102 back to 100 and reports that value below the bound.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/thumbDrags.ts, packages/ui/src/components/Slider/thumbKeys.ts
- size: design
- cause: bounds clamp into the endless gap before conversion back to consumer values
- confidence: sure

## A curve ramp starts with the wrong color after a pen lift at a sample
- where: packages/ui/src/components/Slider/paintGradientCurve.tsx:86 (spannedBand)
- scenario: Supply an Along path made from two equally long horizontal subpaths, from x=0 to 20 and x=120 to 140 in reading order. Paint it with samples 2. The second painted segment starts at x=120 because trackShapeD leaves the lift from its after side. The gradient for that segment instead starts at x=20 because run.at(0.5) defaults to the before side. The visible stroke begins five-sixths of the way through that segment's color ramp.
- evidence: read
- severity: low
- size: function
- cause: the gradient chord and the stroke sample different sides of a path lift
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

<!-- done: 11 findings, files read: 22 -->
