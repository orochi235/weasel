## A one-sample gradient on a full ring paints only its last color
- where: packages/ui/src/components/Slider/paintGradientCurve.tsx:84 (spannedBand)
- scenario: Use a full circle starting at 0°, centered at (200, 200) with radius 40px, thumbFit="overhang", samples: 1, and a red-to-blue ramp. The sole gradient has identical start and end coordinates because the run closes. SVG uses the last stop color for that degenerate gradient, leaving the entire ring blue instead of showing the red-to-blue transition.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/paintGradientCurve.tsx
- size: function
- cause: coincident chord endpoints on a closed run
- confidence: sure

## Clicking an unticked slider thumb can delete it without a drag
- where: packages/ui/src/components/Slider/thumbDrags.ts:88 (thumbRun)
- scenario: On an Along slider with showStops={false}, trackHeight={4}, a 24px dot thumb and onRemoveThumb returning true, click the dot 8px off the centerline and release at the same point. The press opens the action and its release goes through droppedAt. The 6px drop threshold is exceeded, so a stationary left click removes the thumb.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/thumbDrags.ts
- size: line
- cause: drop check runs for releases without pointer travel
- confidence: sure

## A ring track press can move a farther thumb across the dial
- where: packages/ui/src/components/Slider/sliderDrags.ts:77 (trackRun)
- scenario: Use a sufficiently large full ring with thumbFit="overhang", trackClick="move-nearest", and thumbs at fractions 0.4 and 0.9. Press the bare band at 0.03. The thumb at 0.9 is 0.13 turns away across the seam, but the linear fraction comparison selects 0.4, which is 0.37 turns away.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/sliderDrags.ts
- size: line
- cause: nearest-thumb distance ignores wrapping on closed tracks
- confidence: sure

## An ordered region can freeze before its minimum spacing on a log track
- where: packages/ui/src/components/Slider/regionPlace.ts:194 (shiftedPair)
- scenario: Use the RegionsOnALogScale configuration with a 1–1000 domain and no step, and start the thumbs at 10 and 12. Drag left far enough to put the lower thumb at 1. Keeping the ratio of 1.2 and the required value gap of 0.999 allows the pair to move to approximately [4.995, 5.994]. The requested placement violates the gap and the fallback only tries track ends, so both thumbs jump back to [10, 12].
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/regionPlace.ts
- size: function
- cause: continuous fallback has no candidate at the minimum partner gap
- confidence: sure

## Inserting a thumb during a region drag can break ordered constraints
- where: packages/ui/src/components/Slider/regionDrag.ts:23 (regionRun)
- scenario: Start dragging the region between identified ordered thumbs at 20 and 40 on a 0–100 track. While the pointer is held, the controlled parent inserts a new identified thumb at 50. Continue right by 20 value units. Both original ids are still tracked, so the edit writes [40, 60, 50] in list order because the region's limits were calculated before the new outer neighbor existed.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/regionDrag.ts, packages/ui/src/components/Slider/sliderDrags.ts
- size: function
- cause: region neighbor limits are captured only at press
- confidence: sure

## Bounds can forbid Infinity while a drag still emits it
- where: packages/ui/src/components/Slider/thumbDragValues.ts:35 (draggedValue)
- scenario: Set min=0, max=100, step=10, endless="max", and give a thumb at 90 bounds [0, 105]. Drag to the end stop. The scale returns the track's 110 sentinel, then draggedValue clamps it to 105. The endless adapter converts 105 to Infinity because it is halfway across the gap. The callback receives Infinity even though the supplied upper bound is finite. A region drag rejects the same intermediate value via restsAt.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/thumbDragValues.ts, packages/ui/src/components/Slider/thumbDrags.ts
- size: function
- cause: clamping to bounds after snap can return a forbidden gap value
- confidence: sure

## A gradient sample at a path lift anchors the outgoing ramp to the wrong subpath
- where: packages/ui/src/components/Slider/paintGradientCurve.tsx:86 (spannedBand)
- scenario: Paint an overhanging Slider along a path with equal segments `M0 0 H100 M1000 0 H1100`, using two samples and a grayscale ramp. At fraction 0.5 the second painted segment starts at x=1000, but its gradient starts at x=100 because run.at uses the before-lift station by default. The second segment opens near white instead of mid-gray.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/paintGradientCurve.tsx
- size: function
- cause: one station is used for both sides of a path lift
- confidence: sure

## A CSS length for curved tick height can leave the drop threshold inside the ticks' reach
- where: packages/ui/src/components/Slider/sliderGeometry.ts:100 (reachOf)
- scenario: Set a curved slider's --rp-tick-length to calc(14px * 2), with a 7px trackHeight, visible stops, and removal enabled. The ticks are 28px tall, but the geometry rejects the calc string and reports the 14px fallback reach. Releasing a dragged thumb 24px off the centerline removes it because the measured threshold is 21px, even though the same 28px tick height expressed as a literal uses a 42px threshold.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/sliderGeometry.ts
- size: function
- cause: drop geometry parses the custom property instead of resolving its length
- confidence: sure

## A forbidden stretch can send a region back to its start instead of its near edge
- where: packages/ui/src/components/Slider/regionPlace.ts:66 (boundedReach)
- scenario: With no step or stops on a 0–100 track, start at [10, 30]. Bound the first thumb to [0, 20] whenever its partner is in [40, 60], and to [0, 100] otherwise. Drag +20. The requested [30, 50] is illegal, but [20, 40] is a legal fallback. The bounds at press do not supply that edge, and boundedReach sees the legal far endpoint [80, 100] and skips the search. That endpoint lies past the request, so the pair stays at [10, 30].
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/regionPlace.ts
- size: function
- cause: fallback searches to the track limit instead of the rejected request
- confidence: sure

## Shift-drag can ignore a thumb's updated bounds
- where: packages/ui/src/components/Slider/thumbDrags.ts:114 (shiftAllRun)
- scenario: Shift-drag identified thumbs starting at 20 and 40 on a 0–100 track. While they are held, a controlled rerender sets the second thumb's upper bound to 50. Continue to a shift of +20. The group edit still writes 60 for that thumb because boundsAt was absent when the press began and the same ids keep the edit open.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/thumbDrags.ts, packages/ui/src/components/Slider/sliderDrags.ts
- size: function
- cause: shift-all captures the bounds configuration at press time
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
