## Move-nearest chooses the wrong thumb across a closed track's seam

- where: packages/ui/src/components/Slider/sliderDrags.ts:77 (trackRun)
- scenario: On an overhanging full ring with thumbs at fractions 0.98 and 0.25, press the bare band at 0.04 with move-nearest enabled. The 0.25 thumb moves and gets focus. The 0.98 thumb is only 0.06 turns away and should be picked.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/thumbPile.ts
- size: line
- cause: linear fraction distance on a closed run
- confidence: sure

## A one-segment gradient on a ring collapses to a solid color

- where: packages/ui/src/components/Slider/paintGradientCurve.tsx:86 (spannedBand)
- scenario: Paint a red-to-blue ramp with `samples: 1` on a full ring with `thumbFit="overhang"`. The only SVG gradient uses the chord between fractions 0 and 1. Both ends are at the seam, so the chord is degenerate and the stroke takes the last stop color or projects color along a numerically tiny chord. The ramp should progress around the ring.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/paintGradientCurve.browser.test.tsx
- size: function
- cause: a single chord represents an entire closed run
- confidence: sure

## A sampled gradient leaves holes at path corners

- where: packages/ui/src/components/Slider/paintGradientCurve.tsx:66 (GradientCurve)
- scenario: Paint an overhanging slider along an L-shaped path with equal-length legs. The default even samples split the stroke at the corner. The outer quadrant of the corner is missing from the painted band because the two independent paths have butt caps, while the inner quadrant receives both strokes. A uniform translucent gradient should cover the joined band evenly.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/paintGradientTrack.module.css
- size: design
- cause: abutting independent stroke caps assumes a shared tangent
- confidence: sure

## Region drags can cross an outer thumb moved during the edit

- where: packages/ui/src/components/Slider/regionDrag.ts:23 (regionRun)
- scenario: Start dragging the region between identified ordered thumbs at 20 and 40, with a third thumb at 80. In an onInput-driven rerender, move the third thumb to 55. Continue dragging the pair to 40 and 60. The edit writes the pair into the updated list and leaves 40, 60, 55 because the neighbor limit was computed against 80 when the press started.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/sliderDrags.ts, packages/ui/src/components/Slider/regionPlace.ts
- size: function
- cause: region constraints stay frozen while the edited part is rebased
- confidence: sure

## Shift-all ignores updated bounds on thumbs it still holds

- where: packages/ui/src/components/Slider/thumbDrags.ts:114 (shiftAllRun)
- scenario: Shift-drag identified thumbs at 20 and 40. During the edit, rerender with the second thumb's bounds tightened to [0, 55]. Continue dragging toward 40 and 60. The edit writes 60 into the new thumb object because boundsAt only inspects the press-time list. It should stop at the updated cap.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/sliderDrags.ts
- size: function
- cause: shift-all validates against press-time thumb objects
- confidence: sure

## Ordered regions on a log scale skip the last legal continuous placement

- where: packages/ui/src/components/Slider/regionPlace.ts:188 (shiftedPair)
- scenario: Use an ordered log slider from 1 to 1000 with no step or stops and a region bounded by thumbs at 20 and 25. Drag left by one decade. The requested values [2, 2.5] violate the minimum ordered gap of 0.999. The code looks only at fixed fallback landings, so it leaves the region at [20, 25]. Values near [4, 5] preserve the region's track span while satisfying the gap and are much closer to the requested placement.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/thumbDragValues.ts
- size: function
- cause: fallback omits the continuous boundary imposed by the ordered gap
- confidence: sure

## Gradient samples at a pen lift use the wrong point for the next stroke

- where: packages/ui/src/components/Slider/paintGradientCurve.tsx:86 (spannedBand)
- scenario: Paint an overhanging slider along the two equal-length subpaths `M0 10 H100 M200 10 H300`. At the midpoint sample the second stroke starts at x=200 but its gradient starts at x=100, the end of the preceding subpath. The color on the second stroke begins almost at the next sample color and jumps at the lift even for a continuous input ramp.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/paintGradientCurve.browser.test.tsx
- size: function
- cause: gradient endpoints omit the before/after side of a lift
- confidence: sure

## Curved thumb removal underestimates tick lengths expressed in relative CSS units

- where: packages/ui/src/components/Slider/sliderGeometry.ts:99 (reachOf)
- scenario: Give a curved slider visible ticks of `--rp-tick-length: 2rem` with a 16px root font and the default band thickness. The rendered ticks are 32px and the band is 16px. A release 30px from the centerline already calls onRemoveThumb because the code uses 16px as reach and a 24px cutoff. The tick-based cutoff should be 48px.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/SliderMarks.tsx, packages/ui/src/components/Slider/SliderBody.tsx
- size: function
- cause: raw custom property measurement accepts only literal px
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

<!-- done: 8 findings, files read: 22 -->
