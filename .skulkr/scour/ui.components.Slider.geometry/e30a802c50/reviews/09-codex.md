## Curved gradient overlaps darken translucent colors at sample boundaries
- where: packages/ui/src/components/Slider/paintGradientCurve.tsx:50 (GradientCurve)
- scenario: Paint a curved slider with a constant rgba(0,0,0,0.5) ramp. Each segment except the last extends under its successor, so the overlap composites at 75% opacity and draws a stripe at each sample boundary. The constant ramp should have uniform opacity.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: source-over seam overlap
- confidence: sure

## Curved active ranges leave the inside-fit padding undimmed at a finite endpoint
- where: packages/ui/src/components/Slider/paintGradientCurve.tsx:59 (GradientCurve)
- scenario: Use an inside-fit track with activeRange from min to the midpoint. The straight painter dims the padding before min, but the curved painter leaves that out-of-range padding at full strength because low is zero even though bandLo is negative.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: dimming tests value-span ends instead of band ends
- confidence: sure

## Ordered region drag can squeeze its own thumbs closer than one step
- where: packages/ui/src/components/Slider/regionPlace.ts:144 (shiftedPair)
- scenario: Use an ordered logarithmic slider from 1 to 100 with step 1 and two thumbs at 10 and 12. Drag their region left until the first reaches 1. Equal track travel puts the second at 1.2, although a single-thumb drag or shift-all keeps them at least one step apart.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/regionDrag.ts
- size: function
- cause: region reach excludes the moving pair's minimum gap
- confidence: sure

## A region can jump across a forbidden interval in a dynamic bound
- where: packages/ui/src/components/Slider/regionPlace.ts:59 (boundedReach)
- scenario: On a 0–100 slider with thumbs at 10 and 20, give the first thumb a bounds callback returning [0, 0] while its partner is between 40 and 60 and [0, 100] otherwise. There is room at the far endpoint, so the whole rightward reach is accepted and an intermediate drag produces [40, 50], violating the bound.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/regionDrag.ts
- size: design
- cause: endpoint and bisection checks assume a contiguous feasible interval
- confidence: sure

## An endless endpoint can resize the translated region
- where: packages/ui/src/components/Slider/regionPlace.ts:144 (shiftedPair)
- scenario: On a linear 0–100 slider with step 10 and an endless upper stop at 110, drag the region between 90 and 100 right by 6 value units. Its upper thumb snaps to 110 and the other is carried to the finite endpoint 100. With thumbs at 95 and 100 instead, the same motion snaps the upper one to 110 and independently snaps the other from 105 to 110, collapsing the region.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: both thumbs can quantize to the same endless stop
- confidence: sure

## A region's endless snap can exceed a thumb's bound after the shift is clamped
- where: packages/ui/src/components/Slider/regionPlace.ts:144 (shiftedPair)
- scenario: On a linear 0–100 slider with step 10 and an endless upper stop at 110, put the thumbs at 80 and 100 with a fixed upper bound of 107 on the second. Drag right by 6 value units. The desired snap to 110 is clamped to the shared reach ending at 107, then endAt snaps 107 back to 110 and emits an infinite value outside the bound.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: endpoint snap reapplied after enforcing reach
- confidence: sure

## An off-center thumb grab can make a track endpoint unreachable
- where: packages/ui/src/components/Slider/thumbDrags.ts:51 (thumbRun)
- scenario: On a 200px rail from 0 to 100, grab the thumb at 50 from 6px left of center and drag toward min. The thumb stalls at 3 once the pointer reaches the rail's left end. Continuing another 6px should bring the thumb to min.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: pointer fraction clamped before applying grab offset
- confidence: sure

## Shift-dragging across a closed-track seam reverses the move
- where: packages/ui/src/components/Slider/thumbDrags.ts:82 (shiftAllRun)
- scenario: On a closed path with thumbs at fractions .05 and .5 and allowShiftAll enabled, shift-drag the first thumb toward the start and just across the seam to .99. The independent projection wraps at the seam, so the shift switches from a small negative value to +.94 and pushes the second thumb to the far end. The movement should continue in the same direction and stop when the first thumb reaches the lower limit.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: successive open projections lack a continuous reference turn
- confidence: sure

## A thin curved band can require several times its configured clearance to drop a thumb
- where: packages/ui/src/components/Slider/sliderGeometry.ts:90 (thicknessOf)
- scenario: Pass trackHeight="0.0625rem" with a 16px root font, hide the stops, and drag a thumb off the 1px curved band. The computed 1px stroke is discarded and the fallback 7px thickness makes the drop threshold 10.5px instead of 1.5px.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: computed one-pixel stroke treated as missing styling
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
