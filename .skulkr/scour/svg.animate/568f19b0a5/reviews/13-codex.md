## A held empty trim leaves a round cap visible until the reveal
- where: packages/svg/src/animate/dashLowering.ts:28 (sideAt)
- scenario: A round-capped line has a resting trim end of 0.5 and a start that holds 0.75 until its final key jumps to 0.25 with `{ steps: 1 }`. The final moment reports 0.25 on both sides. The intervening span is marked nonempty, so the offset jumps onto the path at time zero and a zero-length dash draws a cap at 75% for the whole hold. The line should draw nothing until the final key.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a held key's left limit is taken from the destination
- confidence: sure

## Trimming past the clip's end strips the resting trim without writing a replacement
- where: packages/svg/src/animate/plan.ts:244 (withTrimsAsDashes)
- scenario: A path has a static trim from 0 to 0.4 and its only trim-end key is at 1500 ms in a clip explicitly lasting 1000 ms. Lowering strips its static trim and dash before `planClip` skips the generated tracks for starting after the clip ends. Both writers show a full stroke where the skipped animation should leave the resting stroke alone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stroke is edited before track timing is checked
- confidence: sure

## Refusing a track can shorten an inferred pass and restart other tracks early
- where: packages/svg/src/animate/plan.ts:312 (serializeAnimated)
- scenario: A looping clip with no explicit duration has a 1000 ms opacity track and a 2000 ms d track on a path whose outlined stroke makes the morph unwritable. The planner infers a 1000 ms pass from the filtered clip. The opacity should hold its last value for the remaining second of each pass, as it does when the other track is skipped by `planClip` itself.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: duration inferred after removing tracks
- confidence: sure

## Additive tracks are silently exported as replacement tracks
- where: packages/svg/src/animate/plan.ts:145 (planClip)
- scenario: Import the CSS opacity animation from `cssAnimation.browser.test.ts` using `animation-composition: add` over an element with opacity 0.3. Its sampled keys carry increments of 0 to 0.5 and `composite: 'add'`. Export sets opacity to 0 through 0.5 instead of adding those values to 0.3, with no warning.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/css.ts, packages/svg/src/animate/smil.ts
- size: design
- cause: plan discards track composition
- confidence: sure

## Export can expand an imported indefinite accumulation into billions of points
- where: packages/svg/src/animate/easing.ts:57 (staircase)
- scenario: Import a 1 s indefinite additive SMIL animation with `accumulate="sum"` on stroke width. The importer uses `stairOf` to represent its accumulation as a sampled track with one billion steps, as in the indefinite accumulation test in `smil.test.ts`. SMIL writing expands every step into two points. CSS writing can hit the same expansion when framing animated stroke width. Export can exhaust memory instead of returning an SVG or warning and skipping the track.
- evidence: read
- severity: high
- fix: packages/svg/src/animate/framing.ts
- size: function
- cause: unbounded materialization of a compact step count
- confidence: sure

## A numeric CSS length with an explicit plus sign is emitted without units
- where: packages/svg/src/animate/css.ts:29 (cssValue)
- scenario: A caller supplies the SVG presentation value `"+20"` for an animated font size. CSS output emits `font-size: +20` without converting it to `+20px` as it does for `"20"`. CSS rejects the unitless keyframe value.
- evidence: read
- severity: low
- fix:
- size: line
- cause: numeric length pattern omits signed positive forms
- confidence: sure

## Animated word spacing can extend beyond the exported viewBox
- where: packages/svg/src/animate/framing.ts:20 (FONT_PROPS)
- scenario: Export text reading “one two three” with a word-spacing animation from 0 to 40 px and the default viewBox. The writers emit the spacing but automatic framing ignores it and can crop the rightmost word when the spacing grows.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/grownLines.ts
- size: function
- cause: word spacing absent from animated ink bounds
- confidence: sure

## Imported display tracks serialize to invalid display values
- where: packages/svg/src/animate/plan.ts:86 (valueText)
- scenario: Import a SMIL animation with `attributeName="display" values="none;inline"`, then write its clip using either serializer. The SVG reader represents these states by 0 and 1, which the shared writer emits as `display: 0` and `display: 1` or `values="0;1"`. The hide/show sequence is lost because both formats require display keywords.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/framing.ts
- size: function
- cause: generic numeric formatting applied to an encoded keyword
- confidence: sure

## SMIL writes negative or out-of-range keyTimes for legal linear easing stops
- where: packages/svg/src/animate/smil.ts:28 (spanPoints)
- scenario: Import CSS easing `linear(0 -50%, 1 150%)` between two opacity keys and export SMIL. The CSS parser accepts both stops. The SMIL expander inserts them outside the span, so a single 0–1000 ms span emits keyTimes in the order 0, -0.5, 1.5, 1. The browser cannot play the animation. Stops outside the span should affect the interpolated values at its ends while the emitted times stay within 0–1.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/easing.ts, packages/svg/src/animate/keysThrough.ts
- size: function
- cause: expansion uses easing stop positions directly as animation times
- confidence: sure

## An absolute resting trim edge is measured in the wrong coordinates on framed paths
- where: packages/svg/src/animate/trim.ts:39 (trimEdgesOf)
- scenario: Export a framed path with a static start stored as `{ length: 20 }` and an animated end. If the frame scales the stored stroke metrics by 2 relative to the path's SVG coordinates, static export uses a local start length of 10. Animated export uses 20 on the same local length table, shifting the resting edge twice as far along the path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: local path paired with document-space trim
- confidence: sure

## Anchor-paced trim changes speed on a curved segment during export
- where: packages/svg/src/animate/trim.ts:51 (edgeKeysByLength)
- scenario: Animate an anchor-paced trim on a single curved Bézier whose second half covers more distance than its first. At half time the original trim ends at the curve's halfway parameter. The exporter passes only 0 and 1 as map breakpoints, so `keysThrough` preserves a linear tween between the mapped ends and the SVG reveals half the arc length instead. The trim should follow the curve's anchor-to-length map within the segment.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/keysThrough.ts
- size: function
- cause: conversion assumes length is linear between authored anchors
- confidence: sure

## A path morph can invalidate the single-subpath guarantee for animated trim
- where: packages/svg/src/animate/plan.ts:225 (trimRefusal)
- scenario: Animate trim on a path that starts with one line, and animate its d to two separated lines. The single-subpath check only examines the resting path. After the morph, the dash restarts at each move, so a trim intended to reveal just the first run can reveal the same fraction of both runs. The writer should detect the incompatible geometry before lowering the trim.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only the resting path is checked for dash compatibility
- confidence: sure

## Animated framing loses caller-supplied text layouts on synthetic stroke states
- where: packages/svg/src/animate/framing.ts:112 (textStates)
- scenario: Supply `textLayout` from a map keyed by each original text node and animate font size on wrapped text, such as a centered paragraph with a late baseline near the bottom of its box. The emitted text uses the supplied line positions, but every synthetic state measured by `grownLines` is a spread copy and misses the layout map. Framing grows fallback unwrapped lines from the top instead of growing the rendered lines around their written baselines, which can crop the larger text.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: layout lookup uses synthetic node identity
- confidence: sure

## An empty dash array clip value emits an empty declaration instead of solid stroke
- where: packages/svg/src/animate/plan.ts:86 (valueText)
- scenario: Give a dashed path a one-key stroke-dasharray track with value `[]`, the SVG reader's representation of `none`. The array joins to an empty string, so the CSS declaration or SMIL set fails to remove the resting dashes. The writer should emit `none`.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: no text mapping for the empty dash pattern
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

<!-- done: 14 findings, files read: 13 -->
