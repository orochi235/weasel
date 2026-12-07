## Path morphs misread compact arc flags and the following coordinate
- where: packages/svg/src/smilPathData.ts:16 (pathPartsOf)
- scenario: Morph from `M0 0 A10 10 0 0110 20` to `M0 0 A10 10 0 0 1 30 20`. Both have the same arc command and flags, but the number regex reads `0110` as one number, so the morph is treated as incompatible. Two compact endpoints can also be reconstructed with the leading zero lost.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilGeometry.ts
- size: function
- cause: command-independent path tokenization
- confidence: sure

## Path morphs emit fractional arc flags
- where: packages/svg/src/smilPathData.ts:24 (writePathData)
- scenario: Interpolate `M0 0 A10 10 0 0 0 10 10` to `M0 0 A10 10 0 0 1 20 10`. At the midpoint the sweep flag is written as `0.5`, outside the path parser's flag grammar. The arc should remain drawable with the interpolated nonzero flag treated as true.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: numeric serialization of boolean arc operands
- confidence: sure

## Interpolation rounds away small path coordinates even at authored keys
- where: packages/svg/src/smilPathData.ts:28 (writePathData)
- scenario: Animate `M0 0 L0.0000004 0` in a tiny viewBox that magnifies the geometry. The same-command target round trip rewrites the endpoint to zero before lowering and scaling, collapsing a segment the static parser can draw.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed precision before applying the import transform
- confidence: sure

## A clipped spline pass changes speed before the cutoff
- where: packages/svg/src/smilLayout.ts:41 (laidOut)
- scenario: An x animation goes from 0 to 100 with `calcMode="spline" keySplines=".4 0 1 1"` and `repeatCount=".5"`. The cutoff value is sampled at the right point, but the added key has no easing, so playback reaches it along a straight line instead of following the first half of the authored spline.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: truncated segment loses its timing curve
- confidence: sure

## Seeking a repeated animation back before its begin can commit a sampled value
- where: packages/svg/src/smilLayout.ts:69 (repeated)
- scenario: An x animation with base 7, `begin="1s" dur="1s" repeatCount="3"` and values 0 to 10 is sampled at 1.5s and then seeked to 0.5s. Animator's nested-window hide commits the outgoing hold at 5, while the tail track is still before its first key. The rectangle should be at 7.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/trackHolds.ts
- size: design
- cause: nested window uses the same committing exit when seeking backward
- confidence: sure

## Morphing between paths unlike the static path retains a new string for every sample
- where: packages/svg/src/smilGeometry.ts:49 (pathDataAxes)
- scenario: A static `M0 0 L10 0` path has an indefinitely repeating d animation between two cubic paths whose commands match each other. The sampler interpolates those cubics, but the target sees every distinct intermediate cubic as incompatible with the static line template and adds it to `others`. Playback keeps growing the array and scanning it on every new sample.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: append-only interning of sampled paths
- confidence: sure

## Discrete points animations with different vertex counts fail during sampling
- where: packages/svg/src/smilGeometry.ts:127 (createGeometryTargets)
- scenario: A triangle's discrete points animation steps to a four-vertex polygon. The target infers six axes from the triangle, and animator's targetStops rejects the eight-number key before it can apply the step.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target axes inferred from the static vertex count
- confidence: sure

## Animating a dash pattern with a different number of entries fails
- where: packages/svg/src/smilPaints.ts:64 (dashLens)
- scenario: A stroke starts with `stroke-dasharray="4 2"` and has a frozen animation between two four-entry patterns. The lens keeps the two-entry initial value despite the requested length of four. The target infers two axes, and animator rejects the keys during sampling.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilBinder.ts
- size: function
- cause: fixed array axes derived from the unnormalized base pattern
- confidence: sure

## Animated dashes scale with transforms even on a non-scaling stroke
- where: packages/svg/src/smilPaints.ts:70 (dashLens)
- scenario: A path with `vector-effect="non-scaling-stroke"` under `scale(2)` animates its dasharray to `4 2`. The animated pattern is stored as `8 4`, although lowering the same static pattern leaves it at `4 2`. The offset lens has the same problem because it checks for a pixel wrapper on the numeric offset instead of on the width.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dash lenses ignore the stroke's screen-pinned width
- confidence: sure

## A fill animation preserves alpha from the color it replaces
- where: packages/svg/src/smilPaints.ts:34 (colorLens)
- scenario: A rect with `fill="#f008"` animates to opaque blue. Static lowering folds the original color's alpha into paint.opacity and stores an opaque RGB color. The lens copies that opacity to blue, so the result remains translucent even though no fill-opacity was specified.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilShapes.ts, packages/svg/src/smilBinder.ts
- size: design
- cause: stored opacity conflates color alpha with independent opacity
- confidence: sure

## An inherited paint stops following its parent even before a child animation begins
- where: packages/svg/src/smilShapes.ts:90 (animatedFromOf)
- scenario: A red group animates its fill from red to blue starting at 0s. A child rect has no fill declaration and animates its own fill beginning at 3s. Source discovery assigns the rect solely to its own animation, so at 0.5s it still shows static red instead of the group's sampled fill.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilBinder.ts, packages/svg/src/smilPaints.ts
- size: design
- cause: inheritance tracks one source for the entire timeline
- confidence: sure

## An animated group's paint misses leaves instantiated through use
- where: packages/svg/src/smilShapes.ts:85 (animatedFromOf)
- scenario: A group animates fill from red to blue and contains a use of an unstyled rect in defs. Static lowering passes the use site's inherited red into the copy, but parse skips animated paint provenance inside use and the outer use is not an ancestor of the copied draft for paint spreading. A use of a single rect can acquire provenance at the outer readChild, but a use of a group acquires it on the wrapper only, leaving its rects red.
- evidence: read
- severity: medium
- fix: packages/svg/src/parse.ts, packages/svg/src/use.ts
- size: design
- cause: instance ancestry is missing from animated paint provenance
- confidence: likely

## A syncbase begin on an endless animation's end emits an infinite key time
- where: packages/svg/src/smilTime.ts:81 (createTimes)
- scenario: Animation a repeats indefinitely and b has `begin="a.end" dur="1s"`. The end reference resolves to Infinity, then b gets both begin and end at Infinity. The layout emits a nested track at Infinity and the reader marks the clip endless. The dependent animation should never start, and should contribute no track.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unresolved sync events represented as clock times
- confidence: sure

## Independent syncbase edges can be mistaken for a dependency cycle
- where: packages/svg/src/smilTime.ts:75 (createTimes)
- scenario: Put a first with `begin="b.begin"`, then b with `begin="0s" end="a.begin+1s" dur="5s"`. When resolving a's begin the reader requests b's whole interval, then tries to resolve b's end through a and reports a cycle. It caches b without the one-second cutoff. Both begins are at zero and b's end follows from those begins without a cycle.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: dependency tracking at animation granularity instead of edge granularity
- confidence: sure

## A repeat(0) reference fires at the initial begin
- where: packages/svg/src/smilTime.ts:82 (createTimes)
- scenario: With a finite simple duration and `begin="a.repeat(0)"` on b, the resolver schedules b at a's initial begin. Repeat events start at the first repeat, whose index is 1, so index 0 should never trigger b.
- evidence: read
- severity: low
- fix:
- size: line
- cause: no minimum repeat-event index
- confidence: sure

## Group stroke-length animation skips the scale baked into unanimated descendants
- where: packages/svg/src/smilShapes.ts:45 (noteShape)
- scenario: A group with `transform="scale(2)" stroke="black"` animates stroke-width and contains a plain rect. The rect receives animated paint provenance, but noteShape records no matrix for it because no animation directly targets it. The binder therefore uses scale 1 for the inherited width keys even though static lowering doubled the rect's stroke width.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilBinder.ts
- size: design
- cause: inherited animation recipients lack baked length metadata
- confidence: sure

## A geometry preview bypasses an animateTransform translation
- where: packages/svg/src/smilGeometry.ts:93 (createGeometryTargets)
- scenario: A rect animates width and also animates translate from 0 to 100. The geometry ply supplies an absolute path without a pose and the transform ply changes only the pose's x or y. plyPath returns the geometry path in place because its ply has no box to carry, so during the width animation the translation does not reach the drawn path.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilTransforms.ts
- size: design
- cause: geometry and transform previews use incompatible override frames
- confidence: sure

## Finishing a transform overwrites geometry already committed by another track
- where: packages/svg/src/smilTransforms.ts:155 (createTransformTargets)
- scenario: A rect starts at width 10, freezes its width animation at 20 after one second, and freezes a translate animation after two seconds. Transform commit builds the final pose from the width-10 pose captured at bind time and installs that box over the width-20 path. The renderer fits the path into width 10, undoing the frozen width.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilGeometry.ts
- size: design
- cause: transform commits replace the entire pose from a stale snapshot
- confidence: sure

## A group starting at scale(0) cannot grow back when animated
- where: packages/svg/src/smilTransforms.ts:99 (changeOf)
- scenario: A group starts at `transform="scale(0)"` and animates scale from 0 to 1. Its descendants have already been collapsed by the group matrix. Only shape records can store unbaked geometry, so group changeOf tries to invert the singular own transform and returns null for every sample. The group should become visible as scale increases.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilShapes.ts, packages/svg/src/parse.ts
- size: design
- cause: singular transform recovery only retains a leaf's unbaked geometry
- confidence: sure

## Overlapping replacement transforms use document order even when the earlier element begins later
- where: packages/svg/src/smilTransforms.ts:78 (transformUnder)
- scenario: The first animateTransform in a rect begins at 2s and translates it, while the second begins at 0s and scales it. During overlap, the later-beginning translation should replace the scale. The stack instead applies its entries in document order and the scale replaces the translation.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilShapes.ts, packages/svg/src/smil.ts
- size: design
- cause: transform stack priority ignores active begin times
- confidence: sure

## A geometry commit moves the pivot of a static rotation
- where: packages/svg/src/smilGeometry.ts:123 (createGeometryTargets)
- scenario: A 10-by-10 rect has `transform="rotate(90 5 5)"` and freezes an x animation at 20. Import stores the rotation around the original pose center (5,5), and the live path draws through that pivot. The commit preserves the angle but puts the pose center at (25,5), causing a jump. The authored transform still rotates around (5,5) after the x change.
- evidence: read
- severity: medium
- fix: packages/svg/src/parse.ts, packages/svg/src/smilShapes.ts
- size: design
- cause: box replacement shifts the encoded rotation pivot
- confidence: sure

## Recovering an animated shape from a singular transform loses its even-odd fill
- where: packages/svg/src/smilShapes.ts:59 (noteTransform)
- scenario: A path with two same-direction nested contours has `fill-rule="evenodd" transform="scale(0)"` and animates scale up to 1. The unbaked path is recorded before parse stamps the even-odd rule onto the lowered path. The transform preview uses that unbaked path, filling the hole with the default nonzero rule.
- evidence: read
- severity: medium
- fix: packages/svg/src/parse.ts
- size: line
- cause: unbaked geometry captured before fill rule is applied
- confidence: sure

## Transform animation leaves its element's clip outline behind
- where: packages/svg/src/smilTransforms.ts:175 (createTransformTargets)
- scenario: A group has a ten-unit-wide clip and animates a translation by 100 units. The binder passes only descendant marks to the transform target, so it moves the artwork but leaves the outline path on the group at its original position. The translated artwork disappears behind a clip that should move with it.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilBinder.ts
- size: function
- cause: transform reach excludes draft groups carrying clip geometry
- confidence: sure

## A color animation creates a stroke at the default width even when a width was authored
- where: packages/svg/src/smilPaints.ts:32 (colorLens)
- scenario: A rect with `stroke="none" stroke-width="8"` animates its stroke color from red to blue. Static lowering omits the invisible stroke holder and the color lens creates a holder with width 1 times the placement scale. The new visible stroke should use the authored width 8.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilShapes.ts, packages/svg/src/smilBinder.ts
- size: design
- cause: width metadata discarded while stroke paint is none
- confidence: sure

## A max duration does not cap the active interval
- where: packages/svg/src/smilTime.ts:118 (createTimes)
- scenario: An x animation goes from 0 to 90 with `dur="3s" max="1s" fill="freeze"`. SVG cuts the active interval at one second and freezes x at 30. The interval calculation ignores max and the clip keeps animating to 90 over three seconds. A dependent animation timed by this animation's end is delayed too.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: active duration ignores SMIL interval bounds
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

<!-- done: 25 findings, files read: 8 -->
