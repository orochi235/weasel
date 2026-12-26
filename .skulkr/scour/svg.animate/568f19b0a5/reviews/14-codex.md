## An overshooting trim draws a repeated dash at the start of the path
- where: packages/svg/src/animate/dashLowering.ts:72 (gapOf)
- scenario: Move a trim from [0.2, 0.3] to [0.99, 1] with easeOutBack on both edges. The dash keeps this easing because both edges share it and the length stays positive. Near peak overshoot the start exceeds 1.06, so the preceding repeat ends about 0.06 into the path with the chosen gap of 1.0001. The intended trimmed stroke is empty while both edges lie past the end.
- evidence: read
- severity: medium
- size: function
- cause: gap uses keyed positions without easing extrema
- confidence: sure

## A bezier cut at its turning point can lose all motion before the cut
- where: packages/svg/src/animate/cutKeys.ts:46 (keysWithin)
- scenario: Animate opacity from 0.5 to 1 over 1000 ms with bezier [1/3, 0, 2/3, -1/3], and set clip duration to 500 ms. Progress is t²(2t−1), so the opacity dips below 0.5 before returning to 0.5. The cut writes two values that both serialize to 0.5, and the excursion disappears.
- evidence: read
- severity: medium
- size: function
- cause: cut assumes endpoint values encode excursion
- confidence: sure

## Removing an unwritable morph can shorten the other animations
- where: packages/svg/src/animate/plan.ts:305 (serializeAnimated)
- scenario: With no explicit duration, animate opacity to 500 ms and d to 1000 ms on a path with its trim baked into its geometry. The d track is removed before the duration is inferred, so opacity repeats every 500 ms instead of holding its final value for the remainder of the 1000 ms pass.
- evidence: read
- severity: medium
- size: function
- cause: duration inferred after removing tracks
- confidence: sure

## CSS rejects otherwise valid unitless string lengths
- where: packages/svg/src/animate/css.ts:30 (cssValue)
- scenario: Supply a stroke-width key of "+2" or "1e+2" as numeric SVG attribute text. SMIL writes that text as a valid SVG length, but CSS leaves it unitless because the conversion pattern misses the plus sign. The CSS key is ignored instead of setting the width.
- evidence: read
- severity: low
- size: line
- cause: incomplete SVG number pattern
- confidence: sure

## A trim before its first key can affect the path while other edges move
- where: packages/svg/src/animate/dashLowering.ts:30 (sideAt)
- scenario: Give an end edge keys at 0 and 1000 ms, and a start edge with its very first key after the clip's explicit 1000 ms duration. That start is sampled and baked into every dash key before the planner can apply its rule of skipping tracks whose first key is beyond the pass. The visible trim uses the future start value instead of the resting start.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts, packages/svg/src/animate/trim.ts
- size: function
- cause: edges combined before pass eligibility is determined
- confidence: sure

## SMIL emits out-of-range key times for valid CSS linear easing
- where: packages/svg/src/animate/smil.ts:38 (spanPoints)
- scenario: Import an opacity animation eased by linear(0 -20%, 1 120%) and serialize its clip as SMIL. The CSS parser accepts these stop positions, but SMIL writes negative and greater-than-one keyTimes, invalidating the animation. The easing needs to be evaluated and clipped over the key segment.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/easing.ts
- size: function
- cause: easing stop positions treated as in-segment key times
- confidence: sure

## Re-exporting additive animation silently replaces the underlying animation
- where: packages/svg/src/animate/plan.ts:153 (planClip)
- scenario: Import two CSS opacity animations on one element with animation-composition add on the upper one, each contributing 0.2 at the midpoint. The importer produces a replacement track followed by a composite add track. The plan drops composite, and the two writers output replacement animations, so the upper value 0.2 wins instead of the sum 0.4.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/css.ts, packages/svg/src/animate/smil.ts
- size: design
- cause: composition data dropped at planning
- confidence: sure

## Large valid step counts can exhaust memory during SMIL export
- where: packages/svg/src/animate/easing.ts:57 (staircase)
- scenario: Import CSS that applies steps(1000000000) to an opacity animation and export the clip as SMIL. The CSS importer accepts that count and the writer tries to allocate two points per step before serializing. Export hangs or runs out of memory instead of using bounded output or reporting that the easing exceeds its limits.
- evidence: read
- severity: medium
- size: function
- cause: unbounded step expansion
- confidence: sure

## An animated group stroke property leaks into children with their own strokes
- where: packages/svg/src/animate/plan.ts:319 (serializeAnimated)
- scenario: Give a group an unqualified stroke and a child path its own stroke with the default butt cap. Animate the group's stroke-linecap to square. The static writer only adds child reset attributes for attributes the group sets at rest. The child consequently inherits the animated square cap, although it owns its stroke, and framing still treats it as butt-capped.
- evidence: read
- severity: medium
- fix: packages/svg/src/serialize.ts, packages/svg/src/groupPaintXml.ts
- size: function
- cause: animation does not inform paint inheritance resets
- confidence: sure

## A simultaneous trim and morph can restart the trim on each subpath
- where: packages/svg/src/animate/plan.ts:236 (trimRefusal)
- scenario: A single-subpath stroked node has trim-end animation and d keys that switch to two subpaths. Eligibility uses only the resting geometry, so the export applies one normalized dash to the new path and SVG restarts it on each subpath. That paints part of both runs instead of one pen-order span.
- evidence: read
- severity: medium
- size: function
- cause: trim eligibility ignores morphed geometry
- confidence: sure

## Framing misses miters that grow between morph keys
- where: packages/svg/src/animate/framing.ts:85 (sweptBox)
- scenario: Morph M0 0 L10 0 L0 10 into M0 0 L10 0 L0 -10 with stroke-width 2 and miter limit 10. At 35% the last point is (0, 3), and the miter at (10, 0) reaches roughly x=16.8. Both keyed miters end around x=12.4, and the swept geometry box adds only half the stroke width. The automatic viewBox clips the intermediate join.
- evidence: read
- severity: medium
- size: function
- cause: swept bound ignores miter reach
- confidence: sure

## Animated word spacing can push text outside the automatic viewBox
- where: packages/svg/src/animate/framing.ts:20 (FONT_PROPS)
- scenario: On a narrow live text node containing "one two", animate word-spacing from 0 to 60px. The writers accept the property, but framing stays at the resting text bounds and can clip the second word.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/grownLines.ts
- size: function
- cause: word spacing omitted from ink properties
- confidence: sure

## Font growth is framed around the nearest box edge instead of the written text anchor
- where: packages/svg/src/animate/grownLines.ts:16 (heldAt)
- scenario: Supply a left-anchored text layout with a line spanning x=2 to x=38 inside a box spanning x=0 to x=40. The measured line center coincides with the box center. The heuristic grows equally left and right, but the written line grows from its left anchor. Doubling the font size makes the right edge extend beyond the computed viewBox.
- evidence: read
- severity: medium
- size: function
- cause: inferred anchor from line alignment with box
- confidence: likely

## A brief explicit easing peak bypasses anchor-paced trim conversion
- where: packages/svg/src/animate/keysThrough.ts:62 (spanThrough)
- scenario: Trim a path with consecutive straight segments of lengths 10 and 90 by anchor pace. Animate the end from 0 to 0.25 with linear(0, 4 1%, 0 2%, 1). The easing reaches the end of the path at 1% before returning below the first anchor boundary. The first interior probe is at about 4.17%, so the conversion keeps the original easing on mapped endpoints of 0 and 0.05. The exported peak reaches only 0.2 of the path instead of 1.
- evidence: read
- severity: medium
- size: function
- cause: sampled range check precedes breakpoint expansion
- confidence: sure

## Cutting a tween between CSS lengths freezes it at its first value
- where: packages/svg/src/animate/lerpFor.ts:7 (lerpFor)
- scenario: Serialize a CSS stroke-width track from "2px" at 0 to "10px" at 1000, with a 500 ms clip duration. Without the cut the browser interpolates the lengths. With the cut, planning treats the strings as a hold and writes 2px for the whole pass, which should end at 6px.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/cutKeys.ts
- size: function
- cause: numeric SVG lengths in strings cannot blend
- confidence: sure

## A curve with CSS stops outside its interval starts at the wrong value after a cut
- where: packages/svg/src/animate/keysThrough.ts:17 (piecesInto)
- scenario: Cut a 1000 ms opacity tween from 0 to 1 at 500 ms with linear(0 -20%, 1 120%). Expansion puts a key of value 0 at time 0 ahead of a stop at −200 ms. The cut keeps the explicit zero-time value, so the animation begins at opacity 0 even though the easing has already progressed to 1/7 at that time.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/easing.ts, packages/svg/src/animate/cutKeys.ts
- size: function
- cause: easing expansion assumes stops within the segment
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

<!-- done: 16 findings, files read: 13 -->
