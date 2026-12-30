## Cutting an interpolating dash-array animation can turn it into a hold
- where: packages/svg/src/animate/lerpFor.ts:61 (lerpFor)
- scenario: Give a path a CSS stroke-dasharray tween from `[4, 2]` at 0 ms to `[8, 4, 2, 4]` at 1000 ms and export a 500 ms pass → SVG/CSS can interpolate these by repeating the shorter list, so the end should be `[6, 3, 3, 3]`. The length check returns null and the cut keeps the original pattern throughout.
- evidence: read
- severity: medium
- size: function
- cause: equal-length check omits dash-list repetition
- confidence: sure

## CSS export loses a constant replacement above an animated track
- where: packages/svg/src/animate/css.ts:99 (styleOf)
- scenario: Export two `a.opacity` tracks in order, a 0-to-1 tween and a later one-key track with `composite: 'replace'` at 0.4 → the latter becomes a normal declaration and the earlier CSS animation overrides it, so opacity moves instead of staying at 0.4. With an earlier additive track the same lowering also places the replacement below the addition.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts, packages/svg/src/animate/css.ts
- size: function
- cause: static declarations cannot occupy their place in the animation stack
- confidence: sure

## Automatic framing misses width animation on an inherited stroke
- where: packages/svg/src/animate/framing.ts:117 (pathStrokes)
- scenario: Put a path with `inherits: { stroke: true }` and no own stroke under a group with a solid stroke, then animate the group's `stroke-width` from 2 to 20 → the child inherits the wider line in the SVG, but the framing pass has only the width keys and the child's absent stroke. It measures the path with no stroke, so the wider line clips.
- evidence: read
- severity: medium
- size: function
- cause: animated inheritance discards the group's resting paint
- confidence: sure

## A constant animated path is ignored when computing a trim in length units
- where: packages/svg/src/animate/trim.ts:140 (trimsByLength)
- scenario: Export a 100-unit line with a resting trim start of `{ length: 25 }`, an animated trim end, and one `d` key replacing the line with a 200-unit line → the writer applies the replacement throughout, but computes a start fraction of 0.25 from the original line. The stroke starts 50 units along the exported line instead of 25.
- evidence: read
- severity: medium
- size: function
- cause: only changing multi-key path tracks contribute geometry
- confidence: sure

## A stationary interval in a morph straightens an eased anchor trim
- where: packages/svg/src/animate/trim.ts:116 (edgesThroughMorph)
- scenario: Animate `d` on a two-segment path, holding its first shape from 0 to 1000 ms and changing shape after that. Animate an anchor-paced end edge from 0 to 0.4 with ease-in over that first second → the path does not change there so `morphTimes` inserts no samples, and the transformed end keys lose their easing. The first second reveals the stroke linearly.
- evidence: read
- severity: medium
- size: function
- cause: morph sampling follows geometry motion alone and drops edge easing
- confidence: sure

## A future path animation can reject a trim it never interacts with
- where: packages/svg/src/animate/plan.ts:312 (withTrimsAsDashes)
- scenario: Export a stroked single-subpath line with a visible trim animation in a 1 s pass and a multi-subpath `d` key at 2 s → the trim refusal inspects the future shape and drops the trim even though that whole `d` track is later skipped as out of range. The trim should animate over the line that actually plays.
- evidence: read
- severity: medium
- size: function
- cause: trim compatibility examines path keys outside the written pass
- confidence: sure

## Lowering an additive trim silently turns the last delta into an absolute edge
- where: packages/svg/src/animate/trim.ts:189 (dashTracksOf)
- scenario: Supply a replacing `trim.end` track at 0.6 and an additive `trim.end` track from 0 to 0.2 on a stroked line → the generated dash grows from 0 to 0.2 instead of from 0.6 to 0.8. The lowering overwrites the replacing keys and emits a new replacing track without warning.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts, packages/svg/src/animate/trim.ts
- size: design
- cause: edge collection collapses composite tracks before validation
- confidence: sure

## An instantaneous path change smears the trim adjustment before the jump
- where: packages/svg/src/animate/trim.ts:106 (edgesThroughMorph)
- scenario: Change a 100-unit line to a 200-unit line at 1000 ms with a one-step hold easing, keep its trim start at `{ length: 25 }`, and animate the other edge → the required start fraction jumps from 0.25 to 0.125 at 1000 ms. The generated keys instead interpolate during the preceding sample interval, moving the start on the still-short line before the path jumps.
- evidence: read
- severity: medium
- size: function
- cause: morph sampling uses only the post-jump path at the boundary
- confidence: sure

## Cutting a CSS path switch can erase a shape that already appeared
- where: packages/svg/src/animate/cutKeys.ts:43 (cuttable)
- scenario: Export a linear `d` animation from `M0 0L50 0` at 0 ms to `M0 0Q25 20 50 0` at 1000 ms and cut the pass at 750 ms → these command lists switch at 500 ms, which the SVG path binder's `svg-path` interpolation also models. The cut substitutes an end-of-span hold, leaves the line on screen throughout, and never shows the curve.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/cutKeys.ts, packages/svg/src/animate/plan.ts
- size: function
- cause: nonblendable paths are treated as end-jump values during clipping
- confidence: sure

## Inserted CSS color keys darken a fade to transparency
- where: packages/svg/src/animate/lerpFor.ts:62 (lerpFor)
- scenario: Export a `fill` tween from opaque red to transparent black, cut halfway, and use the `svg-color` interpolation that CSS import assigns to an alpha-changing track → the inserted endpoint is half-transparent dark red. The CSS animation and its imported clip both reach full red with half opacity.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/lerpFor.ts, packages/svg/src/animate/plan.ts, packages/svg/src/animate/css.ts
- size: function
- cause: synthesized colors use straight channel interpolation
- confidence: sure

## A nonuniform path frame distorts anchor trim fractions during a morph
- where: packages/svg/src/animate/trim.ts:107 (edgesThroughMorph)
- scenario: Morph local path data under `frame: [2, 0, 0, 1, 0, 0]` between two paths with horizontal and vertical segments. At a key with `d: 'M0 0L100 0L100 100'`, an anchor-paced edge at 0.5 should land on the middle vertex at the local length fraction 0.5 → the trim computation applies the inverse frame to already-local data, measures lengths 50 and 100, and writes 1/3.
- evidence: read
- severity: medium
- size: function
- cause: local animation path is passed as document-space geometry
- confidence: sure

## Unsupported inherited paint can be silently replaced with none
- where: packages/svg/src/animate/ownPaints.ts:13 (unpaintedIn)
- scenario: Import a child path with no own stroke under a group with a gradient stroke and a CSS animation with `stroke` specified only in its middle keyframe. Where the imported node inherits the stroke and has no own stroke object, its empty-list keys represent the underlying gradient → the exporter converts them to `none`, hiding the stroke where the gradient should show and bypassing the unsupported-value warning.
- evidence: read
- severity: medium
- size: function
- cause: absence of a local stroke is treated as absence of inherited paint
- confidence: likely

## Automatic viewBox clips an animation that fills in a dashed stroke
- where: packages/svg/src/animate/framing.ts:25 (INK_PROPS)
- scenario: Export an unfilled 50-unit horizontal path with a 4-unit stroke dashed as `[5, 100]`, and animate `stroke-dasharray` from that pattern to `none` → the bounds pass measures the 5-unit dash at rest, but the final solid stroke reaches x=50. The automatic viewBox cuts off the newly drawn span.
- evidence: read
- severity: medium
- size: function
- cause: framing omits dash properties and measures only resting dash geometry
- confidence: sure

## SVG export applies a weighted track at full strength
- where: packages/svg/src/animate/plan.ts:208 (planClip)
- scenario: Serialize a clip with two equally weighted sampled tracks on one opacity target, one holding 0.2 and one holding 0.8. The clip target mixes those alternative holds to 0.5, but SVG export drops both weights and writes an opaque replacement stack that ends at 0.8. Named weights from `toClip` are also silently dropped.
- evidence: read
- severity: medium
- size: design
- cause: the planner neither carries nor rejects the sampled track's blend weight
- confidence: sure

## Text growing from zero font size stays at its resting bounds
- where: packages/svg/src/animate/grownLines.ts:31 (grownLines)
- scenario: Export live text authored with `fontSize: 0` in a small box and animate its size to 48 → the glyphs grow in the browser, but the framing ratio stays 1 and contributes no growth. The automatic viewBox can clip the title when it appears.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/framing.ts, packages/svg/src/animate/grownLines.ts
- size: function
- cause: zero-size text is never measured at a positive size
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

<!-- done: 15 findings, files read: 14 -->
