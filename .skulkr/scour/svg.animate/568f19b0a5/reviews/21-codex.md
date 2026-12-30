## Cutting a CSS keyword transition can erase its switch
- where: packages/svg/src/animate/cutKeys.ts:43 (cuttable)
- scenario: Export a CSS visibility-independent discrete property such as `stroke-linecap` from `butt` at 0 ms to `round` at 1000 ms, with clip duration 750 ms. Uncut CSS switches at 500 ms. The cutter converts the span to an end hold, then samples `butt` at 750 ms. The emitted animation stays butt throughout.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts
- size: design
- cause: cut uses one discrete interpolation rule for all writer formats
- confidence: sure

## An anchor-paced trim loses its easing even where the morph is resting
- where: packages/svg/src/animate/trim.ts:115 (edgesThroughMorph)
- scenario: Animate the trim end on a straight anchor-paced path from 0.2 to 0.8 with an end hold over 0–1000 ms. Give d identical keys at 0 and 1000 ms and a longer path at 2000 ms. The anchor-paced branch strips easing from the 1000 ms edge key, and morphTimes inserts no samples during the first span because the path is unchanged. The exported trim grows linearly during the first second instead of holding and jumping.
- evidence: read
- severity: medium
- size: function
- cause: unconditional easing removal with sampling conditioned on path movement
- confidence: sure

## A held path morph fades a fixed-length trim edge into the wrong position before the jump
- where: packages/svg/src/animate/trim.ts:110 (edgesThroughMorph)
- scenario: On a straight line, keep a trim end fixed at 50 user units and animate the start fraction. Give d a one-step end hold from a 100-unit line to a 200-unit line over 1000 ms. The generated end edge is sampled at 0.5 of the path through the last interior sample, then linearly moves toward 0.25 before the path changes. The trim visibly shrinks prematurely and should stay at 50 units on both sides of the jump.
- evidence: read
- severity: medium
- size: function
- cause: morph sampler emits only the right side of a path discontinuity
- confidence: sure

## Trim tracks silently replace additive tracks with absolute fractions
- where: packages/svg/src/animate/trim.ts:187 (dashTracksOf)
- scenario: An end edge resting at 0.5 has a sampled additive trim.end track from 0 to 0.2. The generated dash grows from zero to 0.2 instead of from 0.5 to 0.7. Lowering discards the composition flag before the planner can reject or report it.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts
- size: design
- cause: trim lowering retains only key arrays
- confidence: sure

## A short overshoot through an anchor boundary is missed between samples
- where: packages/svg/src/animate/keysThrough.ts:78 (spanThrough)
- scenario: An anchor-paced trim on a two-segment path with unequal segment lengths approaches the first boundary at 0.5 using an overshooting cubic easing. Choose the final edge just below 0.5 so the cubic's interior peak is slightly above 0.5, while both adjacent 1/24 probes are below it. easingRange detects the crossed boundary, but the emitted keys never include the excursion onto the second segment.
- evidence: read
- severity: low
- size: function
- cause: extrema used for range classification but omitted from root probes
- confidence: sure

## CSS export cuts translucent color tweens using straight RGB
- where: packages/svg/src/animate/lerpFor.ts:62 (lerpFor)
- scenario: Export the CSS-imported equivalent of a red-to-transparent-blue fill tween, with an explicit clip duration halfway through the tween. The inserted end key averages the raw red and blue channels, giving translucent purple. Chromium's premultiplied interpolation and the importer's svg-color interpolator both give translucent red at that cut. The same mismatch affects intermediate keys inserted for bounce easing.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts, packages/svg/src/animate/css.ts
- size: function
- cause: color arrays share componentwise list interpolation
- confidence: sure

## A constant d override leaves a fixed-length trim measured against the old path
- where: packages/svg/src/animate/trim.ts:140 (trimsByLength)
- scenario: Serialize a 100-unit line with a trim end resting at 50 units, a moving trim start, and one d key setting the line to 200 units at time zero. The emitted d takes effect, but the resting end is lowered using the original path's 0.5 fraction and draws through 100 units. It should use 0.25 of the replacement line.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts
- size: function
- cause: replacement geometry considered only when multiple d keys differ
- confidence: sure

## A future d track alters trim in a pass where d never plays
- where: packages/svg/src/animate/plan.ts:312 (withTrimsAsDashes)
- scenario: A 100-unit line has a trim end resting at 50 units and an animated start within a 1-second clip. Its d track has keys at 2 and 3 seconds for longer lines. Trim lowering reads the first future shape at all in-pass times and generates a shorter end fraction. planClip skips the d track, so that fraction is drawn on the original line.
- evidence: read
- severity: medium
- size: function
- cause: trim lowering consumes d before checking pass eligibility
- confidence: sure

## Auto-framing resolves a path's em stroke width against the wrong font size
- where: packages/svg/src/animate/framing.ts:234 (withStates)
- scenario: Give a path a font-size track holding 40px and a stroke-width track growing from 1em to 2em. SVG resolves the final width to 80 user units. Auto-framing passes only ancestor sizes into pathStates, so a root path instead uses the default size and frames a much thinner stroke.
- evidence: read
- severity: medium
- size: function
- cause: the path branch ignores its own font-size track
- confidence: sure

## Cutting a CSS dash tween with unequal list lengths freezes the pattern
- where: packages/svg/src/animate/lerpFor.ts:61 (lerpFor)
- scenario: Export a CSS stroke-dasharray animation from [4, 2] to [8, 4, 2, 4] and cut the clip at the midpoint. CSS repeats the shorter list to [4, 2, 4, 2] and interpolates to [6, 3, 3, 3] by the cut. The cutter gets null from lerpFor and exports the old pattern throughout.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/cutKeys.ts
- size: function
- cause: repeatable dash lists treated as fixed-length vectors
- confidence: sure

## A weighted opacity track is exported at full strength
- where: packages/svg/src/animate/plan.ts:181 (planClip)
- scenario: A sampled opacity track has weight 0.5 and moves a path from opacity 0 to 1 over a base opacity of 0.2. Clip playback mixes the track with the base. Both SVG writers export its raw keys as an opaque replacement ending at 1 and give no warning about the lost weight.
- evidence: read
- severity: medium
- size: design
- cause: planning drops track weight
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
<!-- done: 11 findings, files read: 14 -->
