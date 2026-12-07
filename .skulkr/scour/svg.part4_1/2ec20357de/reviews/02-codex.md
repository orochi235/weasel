## Morphing an arc between flag values produces invalid path data
- where: packages/svg/src/smilPathData.ts:38 (lerpPathData)
- scenario: Animate d from M0 0 A20 20 0 0 0 30 0 to M0 0 A20 20 0 0 1 30 0. The midpoint contains a sweep flag of 0.5, which the SVG path reader cannot consume as a flag. Geometry can disappear during the morph instead of drawing an arc with a legal flag.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilGeometry.ts
- size: function
- cause: arc flags treated as continuous coordinates
- confidence: sure

## Compact arc flags are collapsed into one number during path animation
- where: packages/svg/src/smilPathData.ts:16 (pathPartsOf)
- scenario: Use M0 0 A20 20 0 0130 0 and M0 0 A20 20 0 0 1 40 0 as two morph keys. In the first key, 0130 encodes flag 0, flag 1 and x=30. The regex sees 130 as one number, so the two paths are classified as having different commands and step instead of interpolating the x coordinate.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: context-free number tokenizer for arc arguments
- confidence: sure

## Cutting a spline pass makes its remaining segment linear
- where: packages/svg/src/smilLayout.ts:41 (laidOut)
- scenario: Import x from 0 to 100 with dur="2s", calcMode="spline", keySplines="0.42 0 1 1", repeatCount="0.5" and fill="freeze". The importer finds the correct value at 1s, but emits it as a key without easing. At 0.5s playback is halfway to that sampled value instead of evaluating the original spline at one quarter of the pass.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: synthesized endpoint discards the truncated easing curve
- confidence: sure

## Leaving a finite repeat by seeking backward commits the last animated sample before begin
- where: packages/svg/src/smilLayout.ts:69 (repeated)
- scenario: Import a rect with x="3" and a 1s x animation from 0 to 10 with begin="1s" and repeatCount="3". Seek to 1.5s, then to 0.5s. The nested timeline closes and its hold commits x=5, while the tail track is still before its first key. Before begin the rect should show x=3.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/trackHolds.ts
- size: function
- cause: window exit commits in both seek directions
- confidence: sure

## A syncbase begin tied to an endless animation produces an invalid interval
- where: packages/svg/src/smilTime.ts:81 (createTimes)
- scenario: Give animation a dur="1s" and repeatCount="indefinite", then give a second animation begin="a.end" and dur="1s". The end of a resolves to Infinity, so the second interval has begin=end=Infinity; placed emits a nested timeline with an infinite start and infinite window opening. The second animation has no begin and should be omitted with a warning.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: an unresolved syncbase end is accepted as a clock time
- confidence: sure

## Syncbase lookup can permanently cache a failure from a branch with a usable fallback
- where: packages/svg/src/smilTime.ts:125 (createTimes)
- scenario: In document order, use a with begin="1s;b.begin" and b with begin="a.begin+1s". Resolving a eagerly visits b before finishing a; b sees a in the resolving set and is cached as null. Then a resolves to 1s from its offset, but b is still omitted. The usable intervals are a at 1s and b at 2s.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: memoizing provisional failures during recursive resolution
- confidence: sure

## A set that changes the number of polygon points throws during playback
- where: packages/svg/src/smilGeometry.ts:113 (createGeometryTargets)
- scenario: A triangle with points="0,0 10,0 0,10" has a set of points="0,0 10,0 10,10 0,10". The target infers six numeric axes from the triangle, and the sampled set key supplies eight. targetStops throws instead of showing the quadrilateral.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed arity inferred from base geometry for a discrete list
- confidence: sure

## Committing geometry moves the pivot of an authored rotation
- where: packages/svg/src/smilGeometry.ts:123 (createGeometryTargets)
- scenario: A 10 by 10 rect at the origin has transform="rotate(90 5 5)" and freezes an x animation at 10. The active path uses the original pose pivot at (5,5), so its center moves to (5,15). The commit moves the pose box but retains its angle, changing the pivot to (15,5) and putting the rendered center there instead.
- evidence: read
- severity: medium
- fix: packages/svg/src/parse.ts
- size: function
- cause: extracted rotation is tied to the changing bounds
- confidence: sure

## A live translation does not translate a simultaneously sampled geometry path
- where: packages/svg/src/smilTransforms.ts:211 (createTransformTargets)
- scenario: Animate the width of an unrotated rect from 10 to 20 and animate its translate from 0 to 100 over the same 1s. At 0.5s the geometry override has width 15 and keeps its original x. The transform only supplies a pose, and the path ply supplies no pose from which the override stack can carry it. The live path should also move 50 units.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilGeometry.ts
- size: design
- cause: geometry and transform overrides do not carry a shared frame
- confidence: sure

## Committing an animated transform restores stale geometry bounds
- where: packages/svg/src/smilTransforms.ts:155 (createTransformTargets)
- scenario: A rect starts at width 10, freezes a width animation at 20 after 1s and freezes a translation at 100 after 2s. Seek past the width animation while inside the translation, then past the translation. Its commit assigns a full pose derived from the original width-10 box. The width-20 stored path is fitted back to width 10 instead of remaining width 20.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilGeometry.ts
- size: design
- cause: transform writes a captured pose as the current geometry
- confidence: sure

## A singular transform on a group cannot animate its children back into view
- where: packages/svg/src/smilTransforms.ts:99 (changeOf)
- scenario: Wrap a rect in a group with transform="scale(0)" and animate the group's scale from 0 to 1. The group's transform record has no unbaked shape and changeOf cannot invert its own transform. Playback clears the override at every sample, so the children stay collapsed.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilShapes.ts, packages/svg/src/parse.ts
- size: design
- cause: singular recovery retains source geometry only for a single shape
- confidence: sure

## Changing a stroke's dash count can throw during playback
- where: packages/svg/src/smilPaints.ts:66 (dashLens)
- scenario: A stroke with stroke-dasharray="4 4" has a set to "3 1 2 1". The dash lens keeps the two-entry stored array as the target's shape even though the track supplies four entries. targetStops rejects the key instead of applying the new dash pattern.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed arity inferred from a nonempty base dash array
- confidence: sure

## Animated dashes on non-scaling strokes grow with the document transform
- where: packages/svg/src/smilPaints.ts:70 (dashLens)
- scenario: Inside scale(3), give a path vector-effect="non-scaling-stroke" and animate its dash array from "2 2" to "4 4". The static stroke keeps screen-pixel dashes, but the midpoint override writes [9,9] instead of [3,3]. The same scale error applies to an animated dash offset.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dash lenses ignore the stroke's pixel width unit
- confidence: sure

## A delayed child paint animation blocks a live inherited animation from its parent
- where: packages/svg/src/smilShapes.ts:90 (animatedFromOf)
- scenario: A red group animates fill to blue from 0s to 2s. Its rect has no authored fill, and has its own fill animation beginning at 1s. At 0.5s the rect should take the group's animated color. The metadata points exclusively at the rect from parse time, so the group target skips it and the child still shows its static red.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilBinder.ts, packages/svg/src/smilPaints.ts
- size: design
- cause: inheritance source chosen without regard to animation activity
- confidence: sure

## Animated colors retain the original color's alpha in addition to their own
- where: packages/svg/src/smilPaints.ts:35 (colorLens)
- scenario: A rect with fill="rgba(255,0,0,0.5)" sets fill to opaque blue. The static reader folds the red color's alpha into paint.opacity. The color lens writes opaque blue but preserves that opacity, so the blue remains half transparent. The same occurs with stroke color.
- evidence: read
- severity: medium
- fix: packages/svg/src/readPaint.ts, packages/svg/src/smilShapes.ts
- size: design
- cause: original color alpha and presentation opacity share one stored field
- confidence: sure

## SMIL max does not cap an animation's active duration
- where: packages/svg/src/smilTime.ts:118 (createTimes)
- scenario: Animate x from 0 to 100 with dur="10s", max="2s" and fill="freeze". At 5s the import still advances the animation, whereas the active interval should have ended at 2s and frozen at 20. There is also no warning that max was ignored.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: active duration ignores the authored maximum
- confidence: sure

## A degenerate draft loses the placement scale when its transform animates
- where: packages/svg/src/smilReach.ts:43 (createDraftTree)
- scenario: Bind an import placed at half size using the original drafts. A rect with an initial scale(0) has zero width and height in both its draft and scene pose. Its animateTransform to scale(1) uses the unbaked rect, but frameOf assumes placement scale 1. It appears at full size instead of half size.
- evidence: read
- severity: low
- fix: packages/svg/src/smilBinder.ts
- size: design
- cause: placement scale inferred only from degenerate leaf bounds
- confidence: sure

## A looping morph with commands different from the base path retains its sampled strings
- where: packages/svg/src/smilGeometry.ts:49 (pathDataAxes)
- scenario: Give a path a line as its static d and animate indefinitely between two cubic d values. Every new interpolated cubic sampled at a distinct frame time is treated as a different string and appended to others when encoded for the hold. The table persists as long as the target and each lookup scans it, so longer playback keeps more intermediate values and takes progressively more work.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: unbounded interning of sampled alternate path values
- confidence: sure

## Path sampling rounds small but renderable coordinates to zero
- where: packages/svg/src/smilPathData.ts:28 (writePathData)
- scenario: A path in a small viewBox morphs between line endpoints at x=0.0000002 and x=0.0000004. At intermediate frames both coordinates round to zero before the viewBox transform can magnify them. The path should still reach the interpolated endpoint at the document's display scale.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed decimal rounding before SVG coordinate transforms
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
<!-- done: 19 findings, files read: 8 -->
