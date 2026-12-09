## trackShapeD draws a multi-subpath path's partial or reversed stretch with lines bridging the gaps between subpaths
- where: packages/geom/src/track/pathData.ts:46 (trackShapeD)
- scenario: a `pathShape` over a path of two subpaths (e.g. two separate strokes), drawn with `trackShapeD(shape, 0, 0.8)` or `(1, 0)`. Only `from === 0 && to === 1` takes `pathToD`; anything else is the 64-step polyline `M … L … L …`, which joins the last sample of one subpath to the first of the next with an `L`, drawing a line that is not on the track. It should start a new `M` at each subpath boundary (or slice the path itself).
- evidence: read
- severity: medium
- size: function
- cause: polyline fallback ignores subpath breaks
- confidence: likely

## shiftTrack's open `nearest` measures `distance` to the extended track, not to the track
- where: packages/geom/src/track/shift.ts:93 (shiftTrack nearest)
- scenario: `shiftTrack(lineShape(a, b), 10).nearest(p, { open: true })` for `p` beyond `b`: `f > 1`, and `q = at(f, options)` passes `open` through, so `q` is on the line carried past its end and `distance` is the perpendicular distance to that extension. `TrackNearestOptions.open` says "`distance` is to the track either way", and every base shape (line, arc, ellipse, path, run) computes distance at the clamped spot. Should be `at(clamp(f, 0, 1))` (or the clamped base answer).
- evidence: read
- severity: medium
- size: line
- cause: open options passed to the distance probe
- confidence: sure

## pathShape's open `nearest` unwraps only one lap either side, unlike arc and ellipse
- where: packages/geom/src/track/path.ts:33 (pathShape nearest)
- scenario: a closed path track used by a multi-turn control calls `nearest(p, { open: true, about: 2.4 })`. The candidates are only `f - 1, f, f + 1` (f in 0..1), so the answer is at most ~2, not the lap nearest `about` (~2.x). `arcShape` (`mid + wrapPositive(offset - mid + 180, 360) - 180`) and `ellipseShape` (search within ±180° of `about`) unwrap about any `about`. Same question answered two ways; should be `f + Math.round(about - f)`.
- evidence: read
- severity: low
- size: line
- cause: fixed candidate set instead of unwrap about `about`
- confidence: sure

## An open path's `at` carries on straight past its ends but its open `nearest` clamps
- where: packages/geom/src/track/path.ts:32 (pathShape nearest)
- scenario: `pathShape(openPath)`: `at(1.2, { open: true })` is a point straight on past the end (line 27), but `nearest(thatPoint, { open: true })` returns `f = 1`, because `!closed` returns the clamped `f`. `lineShape` extends `nearest` straight in the same case, and `TrackNearestOptions` says a shape that cannot extend clamps — this one can. A drag past an open path's end therefore can't round-trip through `at`/`nearest`. Same in `trackSlice`'s generic branch (slice.ts:38), whose `at` honors `open` but whose `nearest` ignores options.
- evidence: read
- severity: low
- fix: packages/geom/src/track/path.ts, packages/geom/src/track/slice.ts
- size: function
- cause: open nearest not implemented for open paths
- confidence: sure

## tagTypedArrays and typedArrayReplacer miss a `__raw`-only object whose other keys JSON drops
- where: packages/geom/src/typedArrayJson.ts:92 (misreadAsWritten / onlyRawKey)
- scenario: `JSON.stringify(tagTypedArrays({ v: { __raw: 1, note: undefined } }))` writes `{"v":{"__raw":1}}`, since `JSON.stringify` drops undefined- and function-valued keys; `onlyRawKey` counted two keys on the original, so no wrapper was added, and `reviveTypedArrays` reads `v` back as `1`. Same in the replacer path (line 152). The check should count only the keys JSON writes (values not `undefined`, function or symbol), or run on the copy after its children are replaced.
- evidence: read
- severity: low
- size: function
- cause: misread check on keys JSON doesn't write
- confidence: sure

## segmentMidT answers 0, not the middle, for a zero-length curved segment
- where: packages/geom/src/snap/segmentFeatures.ts:15 (segmentMidT)
- scenario: a cubic with all four control points coincident (a degenerate segment from a double-click) gives `segmentLength = 0`, and `segmentTAtLength` returns 0 for `!(total > 0)`, so the "middle" is t = 0, whereas a degenerate line answers 0.5. Snapping a midpoint feature then coincides with the start (no visible harm since the point is the same), so only the parameter is wrong.
- evidence: read
- severity: low
- size: line
- cause: zero-length guard returns start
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
