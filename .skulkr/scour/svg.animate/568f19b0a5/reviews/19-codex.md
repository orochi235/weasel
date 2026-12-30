## CSS animates instantaneous jumps as short ramps
- where: packages/svg/src/animate/css.ts:65 (framesOf)
- scenario: An opacity track has two keys at 500 ms, first 0 and then 1. After separating their selectors, the writer uses linear timing across the new interval, so the SVG briefly shows intermediate opacity instead of holding 0 until the jump.
- evidence: read
- severity: low
- fix: packages/svg/src/animate/css.ts
- size: line
- cause: offset nudging without hold timing
- confidence: sure

## Anchor-paced trim loses easing when a morph track exists
- where: packages/svg/src/animate/trim.ts:105 (edgesThroughMorph)
- scenario: An anchor-paced trim end eases out across a straight segment during the first half of a clip, while its path holds the same shape until the second half. morphTimes emits no interior samples during the hold, and edgesThroughMorph drops the original easing from its keys. The first half plays linearly instead.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/trim.ts
- size: function
- cause: sampling driven solely by path motion
- confidence: sure

## Trim interpolates across a discontinuous path morph
- where: packages/svg/src/animate/trim.ts:105 (edgesThroughMorph)
- scenario: An anchor-paced trim ends at the middle vertex of a two-segment path. A hold on the d track jumps from a path whose first segment is 10% of its length to one whose first segment is 90%. The trim reaches toward 90% during the last sampling interval while the old path is still on screen. The dash should jump with the geometry.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/trim.ts
- size: function
- cause: one geometry sample per time without one-sided values
- confidence: sure

## A morph wholly after the pass can suppress an active trim
- where: packages/svg/src/animate/plan.ts:315 (withTrimsAsDashes)
- scenario: A one-subpath line has a trim reveal from 0 to 500 ms. Its d track first keys at 1000 ms and contains two drawn subpaths. With clip duration 500 ms the planner discards the d track, but trimRefusal sees its keys first and discards the active reveal too.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts
- size: function
- cause: trim eligibility uses unplanned morph keys
- confidence: sure

## CSS stylesheets can put a constant track below an earlier tween
- where: packages/svg/src/animate/css.ts:100 (styleOf)
- scenario: A clip lists an animated opacity track and then a one-key replacement opacity track for the same node. CSS emits the latter as an ordinary declaration, so the earlier animation wins. SMIL emits the second track as a later set animation and gives it priority.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/css.ts
- size: function
- cause: constant replacement leaves the animation stack
- confidence: sure

## Framed morph trim measures path data in the wrong coordinate system
- where: packages/svg/src/animate/trim.ts:107 (edgesThroughMorph)
- scenario: A path under a nonuniform scale has local d keys with one horizontal segment and one vertical segment of equal length. Its anchor-paced end at the middle vertex should lie at half the written path length. Sampled d is already local, but trim measurement applies the inverse frame to it again, making the two segment lengths unequal.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/trim.ts
- size: function
- cause: local morph geometry inserted into a world-space path node
- confidence: sure

## Cutting a CSS path switch moves it to the wrong time
- where: packages/svg/src/animate/cutKeys.ts:43 (cuttable)
- scenario: A linear d track changes from a line to a cubic at keys 0 and 1000 ms. CSS switches incompatible paths halfway, at 500 ms. Exporting a 750 ms pass rewrites the interval as a hold until 1000 ms, so the second shape never appears. The switch at 500 ms lies inside the exported pass.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/cutKeys.ts, packages/svg/src/animate/plan.ts
- size: function
- cause: all nonblending spans converted to end holds
- confidence: sure

## Inserted CSS color keys use straight alpha interpolation
- where: packages/svg/src/animate/lerpFor.ts:62 (lerpFor)
- scenario: A CSS fill track interpolates opaque red to fully transparent blue. An export clipped halfway inserts a half-transparent purple key by averaging all four channels. Native CSS interpolation of the same endpoints in legacy sRGB premultiplies alpha and reaches half-transparent red.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/lerpFor.ts, packages/svg/src/animate/plan.ts, packages/svg/src/animate/css.ts
- size: function
- cause: color treated as a generic numeric list
- confidence: sure

## Automatic framing drops additive stroke widths written as lengths
- where: packages/svg/src/animate/framing.ts:252 (framedOverPlan)
- scenario: A 2-unit stroked horizontal path has a CSS additive stroke-width track from "0px" to "8px". CSS writes the lengths and adds them, reaching a width of 10. Framing filters the string keys out of the additive maximum and leaves a viewBox only 2 units high.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/framing.ts
- size: function
- cause: additive reach only counts numeric key values
- confidence: sure

## Trim lowering silently discards additive composition
- where: packages/svg/src/animate/trim.ts:185 (dashTracksOf)
- scenario: The node's trim start is 0.25 and its one trim-start track adds 0.1. Lowering treats 0.1 as the new start and synthesizes replacement dash tracks before planning can apply or reject additive composition. The visible stroke starts at 0.1 instead of 0.35.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/trim.ts, packages/svg/src/animate/plan.ts
- size: design
- cause: edge collection retains keys alone
- confidence: sure

## Anchor-paced trim can miss an easing overshoot across a vertex
- where: packages/svg/src/animate/keysThrough.ts:78 (spanThrough)
- scenario: An anchor-paced trim end moves from 0 to 0.2406 on a two-segment path, with bezier controls [1/3, 4, 2/3, 1]. At 40% of the span the easing gives 2.08, taking the trim past the middle anchor at 0.5. Both surrounding probes are below 0.5. The range check detects a possible crossing, but the probes bracket neither crossing and the generated keys keep the trim short of the vertex.
- evidence: read
- severity: low
- fix: packages/svg/src/animate/keysThrough.ts
- size: function
- cause: crossing probes omit cubic extrema
- confidence: sure

## Imported group stroke animations lose keys that restore the default paint
- where: packages/svg/src/animate/ownPaints.ts:13 (unpaintedIn)
- scenario: Import a CSS animation on a group whose underlying stroke is the SVG default none. A key explicitly setting stroke to none is imported as the own-paint sentinel, an empty list. The group has no stored stroke and unpaintedIn excludes all such groups, so valueText rejects the sentinel and export drops the entire stroke animation.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/ownPaints.ts
- size: function
- cause: absent group stroke treated as unresolved even at the root
- confidence: sure

## Text framing omits nonbreaking spaces when no font layout is available
- where: packages/svg/src/animate/grownLines.ts:16 (wholeAsLine)
- scenario: Live text such as "10 kg" uses a nonbreaking space and animates word-spacing. Without font measurements, the fallback counts only ASCII spaces, so it adds no width for the space and the automatic viewBox can crop the text as the spacing increases.
- evidence: read
- severity: low
- fix: packages/svg/src/animate/grownLines.ts, packages/svg/src/text/textBounds.ts
- size: line
- cause: fallback and measured layouts count different word separators
- confidence: sure

## Font-size framing grows text runs with their own font size
- where: packages/svg/src/animate/grownLines.ts:38 (grownLines)
- scenario: A live text node contains a single rich-text run with its own 16-unit font size. An animation changes the outer text's font size from 16 to 64. Its tspan retains the explicit size, but the frame planner multiplies its advances by four, expanding the viewBox and shrinking the unchanged text in a fixed display area.
- evidence: read
- severity: low
- fix: packages/svg/src/animate/grownLines.ts, packages/svg/src/text/textBounds.ts
- size: design
- cause: whole-line growth ignores explicit run font sizes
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

<!-- done: 14 findings, files read: 14 -->
