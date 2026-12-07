## Geometry commits lose the translation already committed by a transform target
- where: packages/svg/src/smilGeometry.ts:123 (createGeometryTargets)
- scenario: Bind a rect's width and translate targets at x=0. Commit translate(20), then commit width=30. The width target recomputes x from its initial frame and puts the rect back at x=0. Committing the width should leave the rect translated by 20.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilTransforms.ts
- size: design
- cause: geometry and transform targets keep separate baselines
- confidence: sure

## Arc flag interpolation writes invalid path data
- where: packages/svg/src/smilPathData.ts:34 (lerpPathData)
- scenario: Morph M0 0 A10 10 0 0 0 20 0 to M0 0 A10 10 0 1 0 20 0. The midpoint writes 0.5 in the large-arc flag slot, which only admits 0 or 1. The intermediate path should stay valid.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilGeometry.ts
- size: function
- cause: arc flags treated as coordinates
- confidence: sure

## Compact arc flags are counted as a single number
- where: packages/svg/src/smilPathData.ts:16 (pathPartsOf)
- scenario: Morph M0 0A10 10 0 0120 0 to M0 0A10 10 0 0 1 30 0. The first arc has flags 0 and 1 and x=20. The splitter reads 0120 as one number, so the morph steps between equivalent command structures instead of interpolating x.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: context-free number splitting
- confidence: sure

## Short stroke dashes are not normalized to a common shape
- where: packages/svg/src/smilPaints.ts:64 (dashLens)
- scenario: A path starts with stroke-dasharray="2 4" and animates to a four-entry list. The target returns a two-axis rest value even though its track has four-entry samples. Repeating the baseline pattern can preserve both its appearance and the target's axis count.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only empty dash arrays padded
- confidence: likely

## A partial pass loses the timing curve of its last segment
- where: packages/svg/src/smilLayout.ts:41 (laidOut)
- scenario: Animate x from 0 to 100 over 2s with calcMode="spline", keySplines="0.42 0 1 1", and repeatCount="0.5". The synthesized 1s key has the correct value, but the entire lead-up to it becomes linear because the new destination key has no easing. At 0.5s the track should still sample the original ease-in at one quarter of its duration.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cut pass replaces the segment with an uneased chord
- confidence: sure

## Color animation applies the original color's alpha to each sample
- where: packages/svg/src/smilPaints.ts:34 (colorLens)
- scenario: Animate a fill from rgba(255,0,0,0.5) to opaque blue. Import stores the original alpha as paint.opacity, which colorLens retains even after it writes the sampled alpha into the new hex color. The first sample paints at 0.25 alpha and the last at 0.5 instead of 0.5 and 1.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilShapes.ts, packages/svg/src/parse.ts, packages/svg/src/smilBinder.ts
- size: design
- cause: flattened paint alpha mistaken for independent fill opacity
- confidence: sure

## A color animation starting from no stroke drops the authored stroke metrics
- where: packages/svg/src/smilPaints.ts:32 (colorLens)
- scenario: A rect has stroke="none", stroke-width="6", and stroke-dasharray="3 2". A set switches its stroke to blue. The static import has no stroke holder, so the animation creates a solid stroke of width 1 on an unscaled rect. The blue stroke should use width 6 and the authored dash pattern.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilShapes.ts, packages/svg/src/parse.ts, packages/svg/src/smilBinder.ts
- size: design
- cause: latent stroke style discarded before color binding
- confidence: sure

## A geometry target with a short points baseline drops new vertices
- where: packages/svg/src/smilGeometry.ts:112 (createGeometryTargets)
- scenario: A three-point polygon has a set on points that supplies four points. The default array axes are inferred from the original six numbers, so the sample rebuilt in those axes loses the fourth point. The set should display the four-point polygon.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed array axes inferred from the original point count
- confidence: sure

## Transform commits restore the old box after a geometry change
- where: packages/svg/src/smilTransforms.ts:155 (commit)
- scenario: Bind width and translate targets for a 10-wide rect, commit width=30, then commit translate(20). The transform target applies its delta to leaf.rest and writes width=10 back, fitting the new path into the old width. It should translate the 30-wide rect.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilGeometry.ts
- size: design
- cause: transform writes an entire captured pose
- confidence: sure

## A replace transform cannot recover a group from scale zero
- where: packages/svg/src/smilTransforms.ts:99 (changeOf)
- scenario: A group authored with transform="scale(0)" contains ordinary paths and animates its scale from 0 to 1. No unbaked group geometry is recorded, and the baked transform cannot be inverted, so the paths remain collapsed at the end instead of appearing at full size.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilShapes.ts, packages/svg/src/parse.ts
- size: design
- cause: singular transform recovery only retains an individual shape
- confidence: sure

## Singular transform recovery loses the shape's even-odd fill
- where: packages/svg/src/smilShapes.ts:59 (noteTransform)
- scenario: A compound path with same-direction outer and inner contours has fill-rule="evenodd", starts at scale(0), and animates to scale(1). The unbaked path was recorded before parseLeaf stamps the even-odd rule. The recovered path fills the hole instead of leaving it open.
- evidence: read
- severity: medium
- fix: packages/svg/src/parse.ts
- size: function
- cause: unbaked path captured before fill-rule lowering
- confidence: sure

## An indefinite syncbase end produces a track starting at infinity
- where: packages/svg/src/smilTime.ts:81 (resolve)
- scenario: A set called a has no duration or end, and a second animation has begin="a.end". The resolver returns Infinity, and intervalOf accepts that as the second animation's begin. Layout can then emit a nested track whose at and window start are Infinity. The dependent animation should remain unscheduled because a never ends.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: an indefinite endpoint treated as an ordinary clock time
- confidence: sure

## Resolving a timing cycle can permanently drop an animation with a usable syncbase
- where: packages/svg/src/smilTime.ts:103 (intervalOf)
- scenario: In document order, a has begin="b.begin;1s" and b has begin="a.begin+1s", both with finite durations. Resolving a first caches b as unresolved while a is on the stack, then finds a's 1s fallback. b stays unresolved even though its 2s start can now be computed. Resolving b first finds both starts.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: temporary cycle failure cached as final
- confidence: sure


## Geometry commits move the pivot of a static SVG rotation
- where: packages/svg/src/smilGeometry.ts:123 (createGeometryTargets)
- scenario: A 10×10 rect at the origin has transform="rotate(90 5 5)" and animates x from 0 to 10. Import stores its rotation in the pose. When the x sample is committed, the pose's center shifts to (15,5) and the unchanged angle now rotates around that point. The original fixed pivot (5,5) should carry the rect's center to (5,15).
- evidence: read
- severity: medium
- fix: packages/svg/src/parse.ts
- size: function
- cause: an extracted rotation is reused around a moving box center
- confidence: sure

## Animated dash lengths are scaled on non-scaling strokes
- where: packages/svg/src/smilPaints.ts:70 (dashLens), packages/svg/src/smilPaints.ts:53 (strokeNumberLens)
- scenario: A path under scale(3) has vector-effect="non-scaling-stroke" and dasharray 2 2. The static import leaves the dashes at 2 2, but an animation whose first key is also 2 2 writes 6 6. An animated dash offset is scaled the same way. The animated metrics should use the same units as the static stroke.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scale bypass checks the animated field instead of the stroke width
- confidence: sure

## A removed animation overwrites a lower animation's frozen value
- where: packages/svg/src/smilLayout.ts:49 (withRest)
- scenario: A rect starts at x=0. Its first animation moves x to 10 and freezes at 1s. A later animation runs from 2s to 3s and removes its effect at 3s. The later track commits its static rest key of 0, displacing the first animation's frozen x=10.
- evidence: read
- severity: medium
- fix: packages/svg/src/smil.ts
- size: design
- cause: removal encoded as a write of the static value
- confidence: sure

## Transform priority follows document order even when the earlier element begins later
- where: packages/svg/src/smilTransforms.ts:78 (transformUnder)
- scenario: The first animateTransform replaces the transform with translate(20) starting at 2s. A second animateTransform in markup replaces it with scale(2) starting at 0s and is still running at 2s. The stack applies scale last and suppresses translation. Once the translation begins, its later begin gives it the higher SMIL priority.
- evidence: read
- severity: medium
- fix: packages/svg/src/smil.ts, packages/svg/src/smilShapes.ts
- size: design
- cause: stack order omits interval begin
- confidence: sure

## A zero-size draft loses the scale of its import placement
- where: packages/svg/src/smilGeometry.ts:59 (frameOf)
- scenario: A circle with r=0 shares an SVG with visible shapes. Import the drafts at twice their document scale and animate the circle to r=10. Its path and draft box have zero width and height at bind time, so frameOf uses scale 1 and the circle finishes with radius 10 instead of 20.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilBinder.ts, packages/svg/src/smilReach.ts
- size: design
- cause: import scale inferred from a degenerate box
- confidence: sure

## A group paint animation can override the explicit paint on a referenced shape
- where: packages/svg/src/smilShapes.ts:88 (animatedFromOf)
- scenario: A use inside a group with animated fill references a rect whose own fill is red. The copy initially paints red. When the use is attributed to the group's animation, animatedFromOf checks the use and its ancestors but never the referenced rect's explicit fill. The group's fill track recolors the copy even though red takes precedence over inherited fill.
- evidence: read
- severity: medium
- fix: packages/svg/src/parse.ts, packages/svg/src/use.ts
- size: design
- cause: provenance follows DOM ancestry without the referenced element's cascade
- confidence: sure

## An on-screen geometry sample omits the concurrent transform
- where: packages/svg/src/smilGeometry.ts:92 (reshow)
- scenario: Scrub to a frame where a rect's width and its translation both animate. Geometry supplies an absolute path without a pose on its ply, and the transform supplies only a pose on a separate ply. The scene draws the geometry ply's path where it is, leaving its outline at the unanimated translation. Both sampled changes should appear on the same path.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilTransforms.ts
- size: design
- cause: absolute path override bypasses the transform pose
- confidence: sure

## A group's clip stays behind when its transform animates
- where: packages/svg/src/smilTransforms.ts:179 (createTransformTargets)
- scenario: A group has a rectangular clip and an animateTransform translating it 100 units. The binder hands the transform only mark drafts. Their poses move, but the outline clip on the group's own draft remains fixed and can hide the translated artwork entirely. The clip should translate with the group.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilBinder.ts
- size: design
- cause: reach excludes the draft holding the clip geometry
- confidence: sure

## Equivalent repeated path commands force a morph to step
- where: packages/svg/src/smilPathData.ts:20 (sameCommands)
- scenario: Morph M0 0 L10 0 10 10 to M0 0 L20 0 L20 10. Both paths are a move and two lines, but the explicit second L makes sameCommands reject the pair. The two line endpoints should interpolate as they would if both paths spelled out every L.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilGeometry.ts
- size: function
- cause: comparison uses literal gaps instead of expanded commands
- confidence: sure

## Files read

packages/svg/src/smilGeometry.ts
packages/svg/src/smilLayout.ts
packages/svg/src/smilPaints.ts
packages/svg/src/smilPathData.ts
packages/svg/src/smilReach.ts
packages/svg/src/smilShapes.ts
packages/svg/src/smilTime.ts
packages/svg/src/smilTransforms.ts

<!-- done: 22 findings, files read: 8 -->
