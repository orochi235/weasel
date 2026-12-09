# Findings: geom.part2_3

## A slice of an arc or ellipse so short that its end directions round together, or past each other, comes back as the whole circle
- where: packages/geom/src/track/slice.ts:25 (trackSlice), packages/geom/src/track/slice.ts:30
- scenario: `trackSlice(arc, lo, hi)` rebuilds the slice from `seen(center, at(lo).point)` and `seen(center, at(hi).point)`. When `hi - lo` is a float residue (a fill fraction like `0.1 + 0.2 - 0.3` ≈ 5.5e-17, or any small slice whose center sits far from the origin, where point coordinates carry big ulps), the two points round to the same point, or `atan2` rounds `seen(b)` a hair behind `seen(a)`. `arcShape` then sees `end === start` (raw 0 → `closed`, sweep 360), or `wrapPositive(-ε, 360)` rounds to 360 → 0, again a whole circle. `ellipseShape` does the same through its `wrapPositive(end - start, 360) === 0` test. `trackShapeD` then draws a full ring for a fill that should be empty, and the slice's `length` jumps from ~0 to the circumference. The slice should be a near-point arc. Computing the slice's angles from the spec (`start + sign * lo * sweep`, or the ellipse's parameter offsets) rather than round-tripping through points avoids both the collapse and the precision loss far from the origin.
- evidence: read
- severity: low
- fix: packages/geom/src/track/slice.ts
- size: function
- cause: angles recovered from rounded points
- confidence: likely

## trackShapeD reads an arc's turn from the unclamped `to - from` while drawing between clamped endpoints
- where: packages/geom/src/track/pathData.ts:34 (trackShapeD)
- scenario: `a = shape.at(from)` and `b = shape.at(to)` clamp to 0..1, but `turn = shape.length * |to - from| / radius` does not. On a 90° arc, `trackShapeD(arc, -2, 1)` draws from the arc's start to its end, but `turn` is 3π/2, so the large-arc flag is 1 and SVG draws the 270° arc the other way round the circle. The polyline branch clamps through `at`, so the branches disagree. On the ellipse branch, `whole` also tests the unclamped `|to - from| >= 1`: on a whole ellipse, `(-0.5, 0.5)` draws a full ellipse from `at(0)` through `m = at(0)` to `at(0.5)`, where `at(0)` to `at(0.5)` is what it should draw.
- evidence: read
- severity: low
- fix: packages/geom/src/track/pathData.ts
- size: line
- cause: from/to not clamped before measuring turn
- confidence: likely

## An open path's `nearest({ open: true })` clamps while its `at({ open: true })` runs on past the ends
- where: packages/geom/src/track/path.ts:33 (pathShape nearest)
- scenario: For a path that is not closed, `at(f, { open: true })` with `f > 1` carries on straight along the end tangent. `nearest(p, { open: true })` returns `n.s / length`, which is always in 0..1. So for a point beyond the end, `at(nearest(p, {open}).f, {open})` is not the foot of `p` on the extended track, while a line answers the projected `f`. The same question gets two answers, and it carries into `trackRun`'s open `nearest` and `shiftTrack`'s open `nearest` over a path. `TrackNearestOptions.open` names lines, arcs, ellipses and closed paths as extending and says that "a shape that cannot extend clamps", but an open path can extend, as its own `at` shows.
- evidence: read
- severity: low
- fix: packages/geom/src/track/path.ts, packages/geom/src/track/shape.ts
- size: function
- cause: open-nearest not implemented for open paths
- confidence: sure

## A generic trackSlice's `nearest` ignores `open` although its `at` honors it
- where: packages/geom/src/track/slice.ts:39 (trackSlice, generic branch nearest)
- scenario: For a slice of a path, a shifted track or a run, `at(f, { open: true })` passes `open` through to the base shape and runs past the slice's ends. `nearest(p, { open: true })` drops the options and returns `f` clamped to 0..1. A caller that unwraps or extends through `nearest({ open })` (as `trackRun` and `shiftTrack` do) gets a clamped answer from a slice where the same base shape unsliced would extend.
- evidence: read
- severity: low
- fix: packages/geom/src/track/slice.ts
- size: function
- cause: options parameter dropped
- confidence: sure

## tagTypedArrays decides whether to wrap from the original object, not from the copy it writes
- where: packages/geom/src/typedArrayJson.ts:139 (tagAt)
- scenario: `{ __ta: 'u8', data: x }`, where `x` has a `toJSON` that returns `[1, 2]` (or an object `x` whose copy becomes an array), is checked by `misreadAsWritten(value)`. `untagTypedArray(value)` sees that `data` is not an array, so the object is not wrapped. The copy written is `{ __ta: 'u8', data: [1, 2] }`, and `reviveTypedArrays` reads it back as a `Uint8Array`. The check should run on `copy`. `typedArrayReplacerWrapping` has the same gap: it checks `value` before its children's `toJSON` run.
- evidence: read
- severity: low
- fix: packages/geom/src/typedArrayJson.ts
- size: line
- cause: misread check on pre-toJSON value
- confidence: sure

## tagTypedArrays calls `toJSON` again on what a `toJSON` returned, unlike `JSON.stringify`
- where: packages/geom/src/typedArrayJson.ts:136 (tagAt)
- scenario: `JSON.stringify` calls a value's `toJSON` once and serializes the result as it is. `tagAt` recurses on the result with the same key, so it calls the result's own `toJSON` too. An object whose `toJSON` returns `this`, or another object with a `toJSON` (a `Date` returned from `toJSON` becomes its ISO string here but `{}` under `JSON.stringify`), differs from what `typedArrayReplacer` writes. The `this` case recurses until the stack overflows. The docstring promises "copied as `JSON.stringify` writes it, as `typedArrayReplacer` sees it".
- evidence: read
- severity: low
- fix: packages/geom/src/typedArrayJson.ts
- size: line
- cause: toJSON applied recursively
- confidence: sure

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

<!-- done: 6 findings, files read: 17 -->
