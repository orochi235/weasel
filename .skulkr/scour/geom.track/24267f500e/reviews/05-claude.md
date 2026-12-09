## A zero-length slice of an arc or ellipse sits at the center and reports itself closed
- where: packages/geom/src/track/slice.ts:23 (trackSlice), also :28
- scenario: `trackSlice(arcShape({center:{x:50,y:50}, radius:40, start:-135, end:135}), 0.3, 0.3)` (a gauge fill at a value equal to its start, or JogAlong's `useSlice` with `scrubStretch`'s `[0.5, 0.5]`) returns `arcShape({center, radius: 0, start: 0, end: 0})`. Its every `at(f).point` is the arc's center (50,50), not `shape.at(0.3).point` on the arc. `nearest(p).distance` is measured to the center. Because `start === end` makes `raw === 0`, it also reports `closed: true`, a whole circle. `trackShapeD` of it draws `M 50 50 A 0 0 0 0 1 50 50`, which shows as a dot at the center of the dial under round line caps. The line branch gets this right: `lineShape(a, b)` with a === b sits on the track. Expected: a zero-length shape at `shape.at(lo).point` with `closed: false`.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/slice.ts
- size: line
- cause: degenerate case built at center with start === end
- confidence: sure

## A closed path's open `nearest` cannot unwrap more than one lap from `about`
- where: packages/geom/src/track/path.ts:35 (pathShape nearest)
- scenario: with a closed path shape, `nearest(p, { open: true, about: 2.4 })` considers only `f - 1`, `f` and `f + 1` with f in 0..1, so it answers about 1.4 rather than about 2.4. A knob dragged round several turns that passes its last unwrapped `f` as `about` jumps back a lap. `arcShape` and `ellipseShape` unwrap about any `about` (`wrapPositive(offset - mid + 180, 360)`, and a window of `mid ± 180`). `shiftTrack` and `trackRun` also pass through an `about` taken past 0..1 (`toBase(about)`, `toShape(about)`). Expected: `f + Math.round(about - f)`, as the arc does.
- evidence: read
- severity: medium
- size: line
- cause: fixed candidate set of ±1 lap
- confidence: sure

## `trackRun` with `from > to` reads against its own tangent
- where: packages/geom/src/track/run.ts:69 (trackRun, `reversed`)
- scenario: `trackRun(lineShape({x:0,y:0},{x:100,y:0}), 1, 0)`. Side auto gives `flipped = false`, the reading direction is (1,0), which agrees with the shape's tangent, so `reversed = false`. Then `toShape(g) = 1 - g`, so g = 0 is the right end and g grows leftward, while `at(g).tangent` and `angle` say "reading rightward". `placeAlongRun` lays item 1 at the right end and each next item to its left, each tipped to read left to right, so a label comes out with its glyphs in reverse order. With `from = 0, to = 1` the same stretch reads correctly. `trackRun` accepts `from > to` in every other respect (`lo`/`hi`, `toG` divide by a signed `span`), and its doc promises the stretch is "reversed to read left to right on that side". Expected: the `reversed` test also takes the sign of `span` into account.
- evidence: read
- severity: medium
- size: line
- cause: direction test ignores span sign
- confidence: likely

## `segmentExtremaT` lists a double root twice
- where: packages/geom/src/snap/segmentFeatures.ts:34 (segmentExtremaT)
- scenario: a cubic whose x-derivative touches zero without changing sign has discriminant 0. `quadraticRoots` then returns `[q/a, c/q]` with both values equal, and both are kept. A cusp, where the x and y derivatives vanish at the same t, also contributes the same t from each axis. A snap list built from these gets duplicate candidates at one parameter. Expected: distinct parameters.
- evidence: read
- severity: low
- size: line
- cause: no dedupe after merging roots
- confidence: sure

## A generic slice's `nearest` ignores `open`, though its `at` honors it
- where: packages/geom/src/track/slice.ts:40 (trackSlice generic branch)
- scenario: a slice of a path or shifted track: `at(1.2, { open: true })` carries on past the end through `shape.at(..., options)`, but `nearest(p, { open: true })` drops the options and clamps to 0..1. A drag past the slice's end therefore cannot round-trip through `at`. `TrackNearestOptions` says only "a shape that cannot extend clamps", and this one can extend.
- evidence: read
- severity: low
- size: function
- cause: options not forwarded
- confidence: likely

## Files read
packages/geom/src/snap/segmentFeatures.ts
packages/geom/src/snap/stepLine.ts
packages/geom/src/spline/catmullRom.ts
packages/geom/src/spline/interpolation.ts
packages/geom/src/spline/monotone.ts
packages/geom/src/track/arc.ts
packages/geom/src/track/ellipse.ts
packages/geom/src/track/path.ts
packages/geom/src/track/pathData.ts
packages/geom/src/track/place.ts
packages/geom/src/track/run.ts
packages/geom/src/track/shape.ts
packages/geom/src/track/shift.ts
packages/geom/src/track/slice.ts
packages/geom/src/typedArrayJson.ts
packages/geom/src/view.ts
packages/geom/src/viewToMat3.ts

<!-- done: 5 findings, files read: 17 -->
