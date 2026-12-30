## Numeric display tracks acquire intermediate values when cut
- where: packages/svg/src/animate/lerpFor.ts:51 (lerpFor)
- scenario: A SMIL display track goes from 0 at 0 ms to 1 at 1000 ms with a clip duration of 250 ms. The cut interpolates 0.25 and the planner writes it as inline. The node becomes visible in the exported pass even though the original discrete transition lies beyond the cut.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/cutKeys.ts, packages/svg/src/animate/plan.ts
- size: function
- cause: numeric fast path bypasses display semantics
- confidence: sure

## Cutting incompatible CSS path data past its halfway switch keeps the old shape
- where: packages/svg/src/animate/cutKeys.ts:43 (cuttable)
- scenario: A linear CSS d animation switches from a line to a cubic path between 0 and 1000 ms. Cut at 750 ms, the exporter treats the entire span as a hold and writes the line throughout. CSS switches between these incompatible shapes at 500 ms.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts
- size: function
- cause: all nonblending spans are assumed to switch at the destination key
- confidence: sure

## Trim and morph lowering samples a morph the planner can later drop
- where: packages/svg/src/animate/plan.ts:312 (withTrimsAsDashes)
- scenario: Export a 1000 ms clip with a trim-end animation on a 100-unit line whose resting trim starts at length 20. Give the line a d track with its first key at 2000 ms and a 200-unit line as that key's value, followed by another shape. Morph lowering uses that 200-unit line to set the trim start to 0.1 in the first pass. Planning subsequently drops the d track, so the visible 100-unit line starts its trim at 10 instead of 20.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/trim.ts
- size: function
- cause: trim lowering consumes unplanned morph keys
- confidence: sure

## Animated morphs discard easing on anchor-paced trim even in stationary spans
- where: packages/svg/src/animate/trim.ts:116 (edgesThroughMorph)
- scenario: A path holds the same d from 0 through 1000 ms, then changes shape. Its anchor-paced trim grows on the first span with a one-step hold. morphTimes emits only the two keys for that stationary span, and edgesThroughMorph removes the hold, so the trim grows throughout the second instead of jumping at its end.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/keysThrough.ts
- size: function
- cause: unconditional replacement of mapped edge spans with linear keys
- confidence: sure

## Anchor-paced trim loses overshoot when a mapped breakpoint is crossed between probes
- where: packages/svg/src/animate/keysThrough.ts:78 (spanThrough)
- scenario: A trim edge eases past an anchor and back using a cubic bezier whose short overshoot lies between two of the 24 probes. easingRange detects the excursion and selects the breakpoint, but neither the sample positions nor the crossing finder sees it. The exported trim never reaches the next segment.
- evidence: read
- severity: low
- fix: packages/svg/src/animate/easing.ts
- size: function
- cause: the crossing search omits cubic extrema
- confidence: sure

## A later constant CSS replacement cannot override an earlier animation
- where: packages/svg/src/animate/css.ts:99 (styleOf)
- scenario: Two replacement tracks target the same opacity, first a fade and then a one-key value of 0.5. The second track is emitted as a normal declaration, so the first track's animation overrides it for the entire pass. The later track should win the same way it does when it has two keys or when written as a later SMIL set.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts
- size: function
- cause: static declarations lose track order relative to animations
- confidence: sure

## Framed morphs apply the inverse frame to already-local path data
- where: packages/svg/src/animate/trim.ts:107 (edgesThroughMorph)
- scenario: A path under a horizontal scale of 2 morphs to a local horizontal line of length 100. Its resting trim start is 20 local units and its end is animated. The replacement d is given in local coordinates, but the temporary node retains the frame and trimEdgesOf applies its inverse to the replacement again. It measures a length of 50 and writes a start fraction of 0.4 instead of 0.2.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/framedPath.ts
- size: function
- cause: local morph geometry is treated as document geometry
- confidence: sure

## A trim excursion disappears when another edge keys both ends at the same value
- where: packages/svg/src/animate/dashLowering.ts:142 (spanOf)
- scenario: Over 1000 ms the trim end goes from 0.5 to 1 with linear easing points [0, [1, 0.25], [0.5, 0.5], [1, 0.75], 1]. The start has constant 0.1 keys at 250 and 750 ms. The end equals 1 at both times but drops to 0.75 between them. The span is classified as straight and exact, and its dash never shortens between those keys.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: equal endpoint values are treated as proof an edge stays still
- confidence: sure

## CSS and SMIL exports silently apply weighted tracks at full strength
- where: packages/svg/src/animate/plan.ts:208 (planClip)
- scenario: A path with opacity 0.2 has an additive opacity track from 0 to 0.4 with weight 0.5. The writer emits a full 0.4 addition at the end, yielding 0.6 instead of 0.4. There is no warning that the clip's documented track weight is dropped.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/trim.ts
- size: design
- cause: the shared plan ignores sampled-track weight
- confidence: sure

## Cut CSS color animations blend transparent endpoints in straight RGBA
- where: packages/svg/src/animate/lerpFor.ts:62 (lerpFor)
- scenario: A CSS fill animates from opaque red to transparent blue over 1000 ms, with the clip cut at 500 ms. The exporter inserts half-transparent purple at the cut. CSS premultiplies by alpha, so the midpoint should be half-transparent red.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts, packages/svg/src/animate/css.ts
- size: function
- cause: component-wise interpolation ignores the color's alpha
- confidence: sure

## CSS dash arrays that differ in length stop interpolating when cut
- where: packages/svg/src/animate/lerpFor.ts:61 (lerpFor)
- scenario: A CSS stroke-dasharray track goes from [2, 2] to [10, 10, 20, 20] over 1000 ms and the clip ends at 500 ms. Cutting treats the arrays as incompatible and holds [2, 2], although CSS repeats the first list to four entries and reaches [6, 6, 11, 11].
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts
- size: function
- cause: repeatable SVG dash lists are compared at their original lengths
- confidence: sure

## A root group's own unpainted stroke can suppress its imported color animation
- where: packages/svg/src/animate/ownPaints.ts:13 (unpaintedIn)
- scenario: Import a CSS animation of a top-level group's stroke from none to red. The group has no stroke of its own, so the importer encodes none with the empty own-paint list. On export unpaintedIn excludes the group, the plan rejects the empty color list, and the whole stroke track is skipped.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts
- size: function
- cause: absent group strokes are treated uniformly despite inherited and initial values differing
- confidence: likely

## Font-family animations can extend live text past the automatic viewBox
- where: packages/svg/src/animate/framing.ts:25 (INK_PROPS)
- scenario: Text set in a condensed face changes to a wide monospace face at the same font size. Both writers accept font-family, but framing measures only the condensed text. The wider text can be clipped at the SVG edge.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/grownLines.ts
- size: design
- cause: changes of font face are excluded from ink bounds
- confidence: sure

## Animated negative letter spacing can move ink outside the framed line
- where: packages/svg/src/animate/grownLines.ts:39 (grownLines)
- scenario: Left-anchored 16 px text animates its letter spacing from 0 to -24 px. Glyph origins after the first can move left of the original anchor. Framing keeps only the maximum spacing and can only expand an anchored line to the right, so the new left-side ink can be clipped.
- evidence: read
- severity: low
- fix: packages/svg/src/animate/framing.ts
- size: design
- cause: line growth only models increasing advance
- confidence: sure

## A hold in path geometry makes a fixed-length trim edge slide before the shape changes
- where: packages/svg/src/animate/trim.ts:86 (morphTimes)
- scenario: A 100-unit line holds until 1000 ms and then jumps to 200 units using steps(1). A resting trim start at length 20 should stay at fraction 0.2 and then jump to 0.1. The last sampled interval before 1000 ms interpolates to the new fraction while the old path is still on screen, so the trim starts sliding early.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/dashLowering.ts
- size: function
- cause: morph sampling supplies only one side of a discontinuity
- confidence: sure

## CSS trim warns that native steps became linear even when it retains the steps
- where: packages/svg/src/animate/plan.ts:305 (withTrimsAsDashes)
- scenario: On a single line, rest the trim start at 0 and animate its end from 0.2 to 1 with 6000 steps. The span stays visible and carries the easing into the dash track, so CSS writes steps(6000). onWarn still says the easing was written as a linear tween, even though this case does not require expanding the steps.
- evidence: read
- severity: low
- fix: packages/svg/src/animate/dashLowering.ts
- size: function
- cause: fallback warning is emitted before deciding whether expansion is needed
- confidence: sure

## Cutting mixed em and px CSS lengths silently turns the span into a hold
- where: packages/svg/src/animate/lerpFor.ts:40 (together)
- scenario: With a known 20 px font size, animate stroke-width from 0.1em to 6px over 1000 ms and end the clip at 500 ms. The writer keeps 0.1em across the pass because the units do not combine in lerpFor. A browser interpolates the computed values 2px and 6px and should reach 4px at the cut.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/cutKeys.ts, packages/svg/src/animate/plan.ts
- size: design
- cause: relative CSS lengths are treated like discrete values when cut
- confidence: sure

## Additive trim tracks become absolute dash edges
- where: packages/svg/src/animate/trim.ts:183 (dashTracksOf)
- scenario: A line's own trim end is 0.5. An additive trim-end track runs from 0 to 0.25, so the line should reveal 50% through 75% of its length. Lowering treats the deltas as absolute ends and reveals 0% through 25%, without warning that composition was lost.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts
- size: design
- cause: edge selection drops composition before shared track validation
- confidence: sure

## Files read

packages/svg/src/animate/css.ts
packages/svg/src/animate/cutKeys.ts
packages/svg/src/animate/dashLowering.ts
packages/svg/src/animate/easing.ts
packages/svg/src/animate/framing.ts
packages/svg/src/animate/grownLines.ts
packages/svg/src/animate/index.ts
packages/svg/src/animate/keysThrough.ts
packages/svg/src/animate/lerpFor.ts
packages/svg/src/animate/ownPaints.ts
packages/svg/src/animate/plan.ts
packages/svg/src/animate/reach.ts
packages/svg/src/animate/smil.ts
packages/svg/src/animate/trim.ts

<!-- done: 18 findings, files read: 14 -->
