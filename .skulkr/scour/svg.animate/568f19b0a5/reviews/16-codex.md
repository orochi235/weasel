## Cutting a color tween freezes it at the preceding key
- where: packages/svg/src/animate/cutKeys.ts:15 (cuttable)
- scenario: A 500 ms clip cuts a fill tween whose keys are red at 0 ms and blue at 1000 ms, represented as CSS color strings. Both writers can tween the same pair when the clip is uncut. With the cut, they show solid red through the end instead of the mid-tween color at 500 ms.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/lerpFor.ts
- size: function
- cause: unsupported string interpolation becomes an unconditional hold before sampling the cut
- confidence: sure

## Expanded SMIL staircases have no output budget
- where: packages/svg/src/animate/easing.ts:57 (staircase)
- scenario: Import a 1 s indefinite accumulating SMIL animation on a supported scalar property such as stroke-width, then export its clip to SMIL. The importer emits a sampled additive track with one billion steps over its sentinel duration. Even when the original nested animation is skipped, the surviving sampled track enters staircase and attempts to allocate about two billion point objects.
- evidence: read
- severity: high
- fix: packages/svg/src/animate/smil.ts
- size: function
- cause: unchecked expansion cost of a compact steps easing
- confidence: sure

## Automatic framing ignores animated word spacing
- where: packages/svg/src/animate/framing.ts:20 (FONT_PROPS)
- scenario: Animate word-spacing from 0 to 60 on a live text node reading “one two three” without a supplied viewBox. The writer attaches the animation, but the auto viewBox is measured as though the words never separated and clips the end of the line.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/grownLines.ts
- size: function
- cause: the layout-changing property is missing from the framing model
- confidence: sure

## SMIL emits out-of-range keyTimes for valid CSS linear stops
- where: packages/svg/src/animate/smil.ts:28 (spanPoints)
- scenario: Re-export an opacity tween eased with CSS `linear(0 -25%, 0.5 50%, 1 125%)` as SMIL. The CSS reader supports these explicit stops. The SMIL writer emits negative and greater-than-one keyTimes, in addition to inserting the actual endpoint keys, and the browser rejects the animation.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/easing.ts, packages/svg/src/animate/keysThrough.ts
- size: function
- cause: easing stops are inserted as timeline keys without slicing the curve to the playable interval
- confidence: sure

## A skipped late trim still removes the path's existing trim and dash
- where: packages/svg/src/animate/plan.ts:244 (withTrimsAsDashes)
- scenario: A path has a static trim ending halfway along it. Export a 500 ms clip whose only trim-end key is at 750 ms. Planning skips the generated dash tracks because their first keys follow the pass, but lowering has already removed the static trim. The full stroke appears instead of the original half-stroke.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: node rewrite runs before checking whether any generated animation survives planning
- confidence: sure

## An unsupported final track can shorten every animation in the export
- where: packages/svg/src/animate/plan.ts:299 (serializeAnimated)
- scenario: Export a clip with no explicit duration, opacity keys ending at 500 ms, and a morph on a split path ending at 1000 ms. The morph is correctly skipped with a warning, but both exporters end the pass at 500 ms. With looping enabled, opacity restarts twice as often as on the source clock.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: pass duration inferred after writer-specific filtering
- confidence: sure

## Exported additive tracks replace the values they should add to
- where: packages/svg/src/animate/plan.ts:145 (planClip)
- scenario: Import two stroke-width animations on one path, one replacing from 4 to 8 and the other adding from 1 to 3 over the same interval. The SMIL importer can mark the second sampled track as additive. Export plans both as replacement tracks, so the upper animation supplies 1 to 3 instead of the combined 5 to 11.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/css.ts, packages/svg/src/animate/smil.ts
- size: design
- cause: the shared plan discards track composition
- confidence: sure

## An interpolated miter can extend past the automatic viewBox
- where: packages/svg/src/animate/framing.ts:85 (sweptBox)
- scenario: Morph a width-2 miter stroke with miter limit 10 from `M0 0L10 0L0 10` to `M0 0L10 0L0 -10`. At quarter progress the turn is sharper than at either key, and its outer miter extends to about x=14.24. The endpoint joins extend to about x=12.41 and the swept geometry box adds only a normal stroke around x=10, so the intermediate spike is clipped.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: swept bounds account for cap reach but omit miter reach
- confidence: sure

## Re-exported display tracks contain invalid SVG display values
- where: packages/svg/src/animate/plan.ts:86 (valueText)
- scenario: Import a SMIL display animation that changes a hidden path from none to inline and re-export the clip. The importer stores those states as 0 and 1. The export writes display: 0 and display: 1 in CSS or values="0;1" in SMIL, so the path cannot be shown by the animation. Auto framing also treats numeric 0 as a shown state.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/framing.ts
- size: function
- cause: a binder-specific display representation is serialized as a generic number
- confidence: sure

## A morph can create subpaths that restart a trim dash
- where: packages/svg/src/animate/plan.ts:225 (trimRefusal)
- scenario: Start with a stroked line and a trim beginning at zero and ending at one half. During the pass, a d key switches the geometry to two disconnected lines. The planner accepts both tracks because only the rest path is checked for multiple subpaths. SVG restarts the dash on each new subpath, so ink appears on the second line even when the trim's global window ends on the first.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: trim eligibility is decided from static geometry alone
- confidence: sure

## The automatic viewBox misses growth expressed in relative font sizes
- where: packages/svg/src/animate/framing.ts:41 (numbersOf)
- scenario: A live label with a tight box animates font-size from 100% to 200%. CSS writes those percentages unchanged and the browser doubles the size relative to its parent. The bounds calculation discards both key values and can crop the enlarged label.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: framing recognizes only unitless and px values
- confidence: sure

## Text growth scales fixed negative letter spacing with the glyphs
- where: packages/svg/src/animate/grownLines.ts:35 (grownLines)
- scenario: Give a tightly framed live label fixed negative letter spacing such as -2 and animate its font-size from 16 to 64. SVG quadruples glyph advances while the -2 user-unit spacing stays fixed. Framing quadruples the already tightly spaced line width, shrinking the predicted width by an extra 6 units per spacing interval and clipping glyphs.
- evidence: read
- severity: medium
- fix: packages/svg/src/textBounds.ts
- size: function
- cause: glyph scaling multiplies the fixed spacing component of the measured width
- confidence: sure

## Consecutive trim spans repeatedly scan every key
- where: packages/svg/src/animate/dashLowering.ts:28 (sideAt)
- scenario: Export a few minutes of a recorded trim reveal sampled every frame. Even with one edge and only linear spans, each key time requires full-array scans in writtenOut, timesOf, and the final moment build. A modest 10,000-key recording incurs hundreds of millions of key comparisons on the synchronous export path.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: sorted trim keys are looked up with repeated full-array scans
- confidence: sure

## An empty dash list is exported as an empty declaration instead of none
- where: packages/svg/src/animate/plan.ts:86 (valueText)
- scenario: Import a path with no dash pattern and a SMIL set that holds stroke-dasharray at none. Then add a dash pattern to the path in the editor while retaining its clip. The imported key is an empty list. CSS emits an empty stroke-dasharray declaration and SMIL emits an empty to value, leaving the newly added dashes visible while the clip is active.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: the importer's empty-list representation has no property-specific serialization
- confidence: sure

## Anchor-paced trim stays tied to the rest path during a morph
- where: packages/svg/src/animate/trim.ts:51 (edgeKeysByLength)
- scenario: Morph `M0 0L10 0L100 0` into `M0 0L90 0L100 0` and key an anchor-paced trim end at 0.5 at both ends of the clip. The trim should end at the middle anchor throughout, but lowering maps both keys to the original 10% of length. At the final key the dash still ends at x=10 while the anchor has moved to x=90.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts
- size: design
- cause: anchor-to-length conversion reads a static path while the clip animates its segment lengths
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

<!-- done: 15 findings, files read: 13 -->
