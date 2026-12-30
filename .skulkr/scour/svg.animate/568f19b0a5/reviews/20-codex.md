## Trim lowering drops an edge excursion between equal endpoint samples
- where: packages/svg/src/animate/dashLowering.ts:139 (spanOf)
- scenario: Animate trim-start from 0.2 to 0.4 with a cubic bezier [0, -1, 1, 2/3], and give trim-end constant 0.8 keys at 0, halfway and the end. The curve dips below its initial value then returns to it at halfway. Both ends of the first half sample as 0.2, so it is classified as straight. The trim stays nonempty at every probe and the cubic survives writtenOut, so no intermediate dash key is emitted for the first half and the dip is lost.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/dashLowering.ts
- size: function
- cause: equal boundary values treated as proof of a stationary edge
- confidence: sure

## Breakpoint mapping loses narrow cubic overshoots
- where: packages/svg/src/animate/keysThrough.ts:77 (spanThrough)
- scenario: Animate an anchor-paced edge on a path with two unequal segments from 0 to 0.39065 with cubic bezier [1/3, 0, 2/3, 2]. The edge peaks at about 0.50003 at 80% time, entering the second segment, but both adjacent uniform probes fall below the 0.5 breakpoint. The exact easing range includes the breakpoint and triggers sampling, but the crossing search emits neither crossing nor the peak.
- evidence: read
- severity: low
- fix: packages/svg/src/animate/keysThrough.ts
- size: function
- cause: extrema used to bound the search but omitted from crossing probes
- confidence: sure

## Anchor-paced trims become linear when the morph is resting
- where: packages/svg/src/animate/trim.ts:116 (edgesThroughMorph)
- scenario: Give a two-segment path of unequal segment lengths a linear anchor-paced trim from 0 to 1 during the first second, then morph its d from one to two seconds. Before one second the path is held at the first d key, so the trim should travel through the segment join halfway through the first second. morphTimes adds no samples during this stationary span and edgesThroughMorph emits only the trim endpoints there, so the dash moves at constant distance speed and reaches the join at the wrong time.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/trim.ts
- size: function
- cause: morph sampling replaces anchor mapping even across stationary geometry
- confidence: sure

## A morph after the clip ends can suppress the visible trim
- where: packages/svg/src/animate/plan.ts:282 (trimRefusal)
- scenario: Set duration to 1000 ms. On a stroked one-subpath path, animate trim-end during that second and key a two-subpath d only at 2000 ms. planClip skips the future d track, but trimRefusal still sees that shape in the raw keys and skips the trim that should play on the single-subpath base path.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts
- size: function
- cause: trim eligibility reads morph keys before determining which morph plays
- confidence: sure

## Trim conversion uses the first morph while export plays the later one
- where: packages/svg/src/animate/plan.ts:312 (dOf in withTrimsAsDashes)
- scenario: Put two replacement d tracks on the same two-segment path, with the later track giving the segments substantially different relative lengths. Animate an anchor-paced trim on that path. The later d track wins in the written SVG, but dOf supplies the first track to anchor conversion, so the dash follows the wrong segment lengths.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts
- size: function
- cause: first matching geometry track used despite later-track precedence
- confidence: sure

## Weighted sampled tracks are exported at full strength
- where: packages/svg/src/animate/plan.ts:230 (planClip)
- scenario: Export an opacity track weighted at 0.5, or one with a named crossfade weight. The CSS and SMIL plans emit its full key values as though the track had no weight, with no warning that the resulting opacity differs from timeline playback.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts
- size: design
- cause: track weight is discarded during planning
- confidence: sure

## A static replacement can no longer override an earlier CSS animation
- where: packages/svg/src/animate/css.ts:100 (styleOf)
- scenario: Give one node an animated opacity track followed by a replacement opacity track holding a single key of 0.5. The later track should win, as it does when the SMIL writer appends its set after the animate. The CSS writer puts 0.5 in the normal declaration and the earlier track in the animation cascade, where it overrides 0.5.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/css.ts, packages/svg/src/animate/plan.ts
- size: function
- cause: static tracks and animations occupy different cascade levels
- confidence: sure

## CSS offsets move ordinary early keys in long clips
- where: packages/svg/src/animate/css.ts:79 (offsetsOf)
- scenario: Export a clip with a 100 ms opacity change and a hold out to the 1e12 ms horizon used for indefinite holds by the SMIL importer. The two early offsets both round to zero. The second key moves to 0.0001 percent, which is 1000 seconds into the exported pass. The 100 ms change arrives more than 16 minutes late.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/css.ts
- size: function
- cause: fixed decimal percent precision regardless of clip duration
- confidence: sure

## An implicit unpainted group loses its imported stroke animation
- where: packages/svg/src/animate/ownPaints.ts:13 (unpaintedIn)
- scenario: Import a root-level group with no stroke declaration and a CSS animation that supplies stroke:red only at 100%. The importer represents the underlying default none with an empty list. The group has no stroke object, so unpaintedIn excludes it. valueText rejects the empty color list and the whole animation is skipped instead of returning from none to red.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/ownPaints.ts
- size: function
- cause: absent group stroke is rejected without resolving its inherited or default paint
- confidence: sure

## Inserted color keys blend transparent colors without premultiplication
- where: packages/svg/src/animate/lerpFor.ts:62 (lerpFor)
- scenario: Animate fill from transparent red to opaque blue using easeOutBounce. CSS export inserts keys where the bounce turns. Their RGB channels are blended directly, producing purple at partial alpha, whereas the CSS color interpolation used by the SVG binder stays blue as alpha rises. Cutting the pass through the same color change also writes the wrong endpoint.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/lerpFor.ts
- size: function
- cause: RGBA goes through generic list interpolation
- confidence: sure

## Cutting an incompatible path morph delays a switch already reached
- where: packages/svg/src/animate/cutKeys.ts:43 (cuttable)
- scenario: Animate d from a line to a cubic with the SVG path interpolation, using linear easing and keys at 0 and 1000 ms. Export with duration 750 ms. The interpolator switches to the cubic at 500 ms, but cuttable turns the span into a hold to the 1000 ms key. The shortened export ends on the line and never shows the cubic.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/cutKeys.ts, packages/svg/src/animate/plan.ts
- size: function
- cause: incompatible interpolation treated as an end-of-span hold during cuts
- confidence: sure

## A framed path's animated d is transformed twice when placing the trim
- where: packages/svg/src/animate/trim.ts:107 (edgesThroughMorph)
- scenario: On a path written under a 2× horizontal frame, animate its local d through M0 0 L50 0 L50 50 and keep an anchor-paced trim edge at 0.5. The edge belongs at the join between two equally long local segments. The synthesized node gets the local d but keeps its frame, so strokedLengthsOf applies the inverse frame again, measures segments of 25 and 50, and puts the dash edge at one third of the path.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/trim.ts
- size: function
- cause: local morph geometry is passed to a helper expecting stored geometry
- confidence: sure

## Auto-framing ignores a path's own font size for em stroke widths
- where: packages/svg/src/animate/framing.ts:140 (pathStates)
- scenario: Give a path animated font-size reaching 40px and stroke-width reaching 2em. The browser can draw an 80-unit stroke, but pathStates resolves em against the ancestor sizes only. With the default ancestor it budgets 32 units, so the automatic viewBox can cut off the stroke.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/framing.ts
- size: function
- cause: stroke length conversion uses the inherited font size instead of the path's computed size
- confidence: sure

## An explicit loop count of zero renders differently from timeline playback
- where: packages/svg/src/animate/plan.ts:161 (clipTimingOf)
- scenario: Export a clip with loop:0. The animator's clock normalizes the count to one pass. The CSS writer sets iteration count to zero and the SMIL writer emits repeatCount="0", so the intended single traversal does not play.
- evidence: read
- severity: low
- fix: packages/svg/src/animate/plan.ts
- size: line
- cause: count emitted before timeline pass normalization
- confidence: sure

## Anchor-paced trim movement ramps into an instantaneous morph
- where: packages/svg/src/animate/trim.ts:81 (morphTimes)
- scenario: Hold a two-segment path until a step-end d key swaps the segments' relative lengths. Keep an anchor-paced trim edge at their join. Its normalized distance should jump with d. morphTimes samples both sides of the hold but supplies only one key at the switch, at the new geometry. The preceding sample interpolates toward that new distance while the old geometry is still showing.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/trim.ts
- size: function
- cause: morph discontinuities sampled without separate before and after values
- confidence: sure

## Lowering a trim replaces its additive track with an absolute edge
- where: packages/svg/src/animate/trim.ts:189 (dashTracksOf)
- scenario: Give trim-end a resting value of 0.6 and add a track moving it from 0 to 0.2 through the binder's numeric trim target. Playback moves the edge from 0.6 to 0.8. Export drops the composite and uses 0 to 0.2 as absolute positions, so the drawn stroke starts empty and reaches only one fifth of its length.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/trim.ts, packages/svg/src/animate/plan.ts
- size: design
- cause: trim lowering retains keys alone and drops composition
- confidence: sure

## Animated text framing scales fixed negative spacing on styled runs
- where: packages/svg/src/animate/grownLines.ts:38 (grownLines)
- scenario: Lay out text with an explicit negative letter spacing on a run that inherits the node's font size, then double the font size with a track. The run's spacing is written in fixed user units. Its negative spacing remains in the measured width but is excluded from the tracked count, so grownLines doubles it along with the glyph advances. The estimated line ends short of the actual line and the automatic viewBox can clip it.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/grownLines.ts, packages/svg/src/text/textBounds.ts
- size: design
- cause: fixed run tracking included in the scalable advance estimate
- confidence: sure

## Font family changes can extend text outside the automatic viewBox
- where: packages/svg/src/animate/framing.ts:25 (INK_PROPS)
- scenario: Animate a line of text from a narrow family to a much wider one at the same size. The writer emits the font-family track, but framing only measures the original font, so a line ending near the right edge of the original viewBox can be clipped in the wider family.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/framing.ts
- size: function
- cause: emitted font family tracks are omitted from ink measurement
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
