## Clipping a color tween freezes it at the first color
- where: packages/svg/src/animate/cutKeys.ts:16 (cuttable)
- scenario: Export a fill tween from "#ff0000" at 0 ms to "#0000ff" at 1000 ms with duration 500 ms. Both formats can interpolate these colors on a whole span. At the cut the exporter converts the tween to a hold and writes red at 500 ms, so the entire exported clip stays red.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/lerpFor.ts
- size: function
- cause: string colors have no blend implementation
- confidence: sure

## A trim blocked at both keys can disappear for the entire interval
- where: packages/svg/src/animate/dashLowering.ts:116 (changes)
- scenario: Keep trim.start at 0.9 and animate trim.end from 0 to 0.8 with linear easing stops [0, [1.5, 0.51], [0, 0.52], 1]. A visible stroke flashes near 51% of the pass. Both nearby probes at 50% and 54.17% see an empty span, as do the endpoints, so lowering writes an empty dash throughout.
- evidence: read
- severity: medium
- size: function
- cause: fixed-rate probes miss explicit easing breakpoints
- confidence: sure

## Off-interval linear easing stops produce invalid SMIL key times
- where: packages/svg/src/animate/smil.ts:37 (spanPoints)
- scenario: Import CSS with linear(0 -25%, 1 100%) on a 0-to-1 opacity tween and export to SMIL. The CSS reader accepts the negative stop. SMIL receives a negative keyTime after its initial zero, so it rejects the animation. The easing should enter the pass at progress 0.2 and stay within valid key times.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/keysThrough.ts
- size: function
- cause: explicit easing stops emitted outside their segment
- confidence: sure

## Export expands one imported repeat into a billion staircase steps
- where: packages/svg/src/animate/easing.ts:59 (staircase)
- scenario: Import a 1-second indefinite SMIL stroke-width animation with accumulate="sum" as in the numeric accumulation path exercised by packages/svg/src/smil.test.ts. The imported additive sampled track carries 1e9 steps. SMIL export attempts to allocate two points per step. CSS export with automatic framing also expands the staircase through easingRange for stroke-width. Export can exhaust memory instead of returning a bounded result or warning.
- evidence: read
- severity: high
- size: design
- cause: unbounded expansion of compact repeat data
- confidence: sure

## Imported display keys export as invalid display values
- where: packages/svg/src/animate/plan.ts:88 (valueText)
- scenario: Import a SMIL display animation changing from none to inline. The importer represents those keys as 0 and 1. CSS and SMIL export write those numeric tokens as display values, so the exported node does not toggle. Framing also treats the zero key as showing the node.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/framing.ts
- size: function
- cause: missing conversion from clip display representation
- confidence: sure

## Trim tracks past the clip end erase the node's original trim
- where: packages/svg/src/animate/plan.ts:268 (withTrimsAsDashes)
- scenario: Give a stroked line a static trim from 0.2 to 0.8 and export a 500 ms clip whose only trim.end key is at 1000 ms. Planning rejects both generated dash tracks as out of range, but the stroke was already stripped of its static trim. The whole line shows despite the warning that the animation was skipped.
- evidence: read
- severity: medium
- size: function
- cause: stroke edited before checking whether lowered tracks survive planning
- confidence: sure

## Additive sampled tracks overwrite the animation beneath them
- where: packages/svg/src/animate/plan.ts:190 (planClip)
- scenario: Import a SMIL opacity tween from 0.2 to 0.4 and a later overlapping additive opacity tween from 0 to 0.2. The importer emits a sampled add track. Export writes it with default replacement composition, so the later animation shows 0 to 0.2 instead of the combined 0.2 to 0.6, without warning.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/css.ts, packages/svg/src/animate/smil.ts
- size: design
- cause: sampled compositing mode discarded by the shared plan
- confidence: sure

## Automatic framing crops a miter that forms during a path morph
- where: packages/svg/src/animate/framing.ts:84 (sweptBox)
- scenario: Morph M80 14 L100 0 L80 26 to M80 -26 L100 0 L80 -14 with a width-10 stroke and default miter limit 4. The keys bevel. At halfway the path is M80 -6 L100 0 L80 6, where a legal miter reaches x≈117.4. The swept rectangle extends only to x=105 and the key bounds do not contain the tip, so the default viewBox crops it.
- evidence: read
- severity: medium
- size: function
- cause: swept stroke bound omits miter reach
- confidence: sure

## Automatic framing ignores relative font growth
- where: packages/svg/src/animate/framing.ts:43 (numbersOf)
- scenario: Animate a short live text node in a tight box from font-size 1em to 3em. The CSS exporter writes valid relative lengths, but automatic framing uses the original text bounds because neither key is a bare number or px. The growing text can be clipped.
- evidence: read
- severity: medium
- size: function
- cause: bounds resolve fewer length forms than the writer accepts
- confidence: sure

## Font growth underestimates the width of tightly tracked text
- where: packages/svg/src/animate/grownLines.ts:35 (grownLines)
- scenario: Export a long unwrapped line with negative letter-spacing and a font-size tween from 20 to 40, without a supplied viewBox. The measured width already includes the negative tracking. Doubling that width doubles the tracking deduction in the bounds, while SVG keeps the tracking fixed in user units. With enough letters the final line extends past the frame.
- evidence: read
- severity: medium
- size: function
- cause: font size scaling applied to fixed letter spacing
- confidence: sure

## Group stroke animation reaches child strokes that framing treats as independent
- where: packages/svg/src/animate/framing.ts:135 (inheritedBy)
- scenario: Put a horizontal width-20 stroke with no stated cap inside a group with no static stroke. Animate the group's stroke-linecap to square. The child has no written cap and inherits the animated property, extending 10 units past each end, but the bounds skip it because the child has no inherits.stroke flag. The exported frame clips the caps.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts
- size: design
- cause: animated cascade disagrees with the static inheritance model
- confidence: sure

## Trim lowering silently overrides an explicit dash animation
- where: packages/svg/src/animate/trim.ts:108 (dashTracksOf)
- scenario: Animate both a line's trim.end and its stroke-dasharray, leaving the static stroke solid. Lowering appends a second stroke-dasharray track for the same node. Both writers emit it last, replacing the explicit pattern animation. The warning for a discarded dash checks only the stroke's static dash and never reports this conflict.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts
- size: design
- cause: generated tracks collide with authored targets
- confidence: sure

## A solid CSS dash animation key loses its value
- where: packages/svg/src/animate/plan.ts:95 (valueText)
- scenario: Import a CSS stroke-dasharray animation whose keyframes both use none on a path with a solid base. The dash reader uses empty arrays, which survive normalization when there is no nonempty list. Re-export writes blank dash declarations. Putting that animation on a node with a dashed base then leaves it dashed instead of forcing a solid stroke.
- evidence: read
- severity: low
- size: line
- cause: empty dash list joined into an empty token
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
packages/svg/src/animate/plan.ts
packages/svg/src/animate/reach.ts
packages/svg/src/animate/smil.ts
packages/svg/src/animate/trim.ts

<!-- done: 13 findings, files read: 13 -->
