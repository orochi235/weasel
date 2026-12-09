## shiftTrack's open `nearest` measures distance to the track's extension, not to the track
- where: packages/geom/src/track/shift.ts:93 (shiftTrack → nearest)
- scenario: `shiftTrack(lineShape({x:0,y:0},{x:100,y:0}), 10)`, `nearest({x:150,y:10}, { open: true })`. The base answers f = 1.5, and `at(f, options)` is called with `open: true`, so q is the extended point (150, -10) and distance is 20. `TrackNearestOptions.open` says "`distance` is to the track either way", and lineShape, arcShape, ellipseShape, pathShape and trackRun all measure to the clamped track. The true distance here is to the end (100, -10): about 53.9. A shifted arc read open has the same fault: it measures to the circle carried past the arc's end.
- evidence: read
- severity: medium
- size: line
- cause: `options` (with `open`) forwarded to `at` for the distance point
- confidence: sure

## trackSlice of an arc or ellipse over a vanishing but nonzero stretch comes back as the whole circle
- where: packages/geom/src/track/slice.ts:22 (trackSlice)
- scenario: The only guard against a degenerate slice is `hi === lo`. When `hi - lo` is a few ulps (for example lo = 0.5 and hi = the next double, which a drag shrinking to nothing can produce), `at(lo)` and `at(hi)` round to the same point, and `seen` gives equal `start` and `end`. If `b`'s angle rounds a hair behind `a`'s, `wrapPositive` gives about 360. Either way arcShape/ellipseShape reads this as a whole or nearly whole turn: length 2πr and `closed: true` instead of about 0. The ellipse branch (line 27) has the same fault.
- evidence: read
- severity: low
- size: function
- cause: whole-circle convention keyed on rebuilt angles, not on the slice's span
- confidence: likely

## tagTypedArrays calls `toJSON` again on what `toJSON` returned, unlike JSON.stringify
- where: packages/geom/src/typedArrayJson.ts:139 (tagAt)
- scenario: The doc says tagTypedArrays copies an object "as JSON.stringify writes it". JSON.stringify calls `toJSON` once and then writes the result's own keys. tagAt recurses with `tagAt(toJSON.call(value, key), key)`, so a result that has its own `toJSON` gets that one called too. An object with `toJSON() { return this.when }`, where `when` is a Date, is written `{}` by stringify and the ISO string by tagTypedArrays. `toJSON() { return this }` works under stringify but overflows the stack in tagAt.
- evidence: read
- severity: low
- size: line
- cause: recursion re-enters the toJSON branch
- confidence: sure

## tagTypedArrays and typedArrayReplacer disagree on a typed array that has a `toJSON` (Node `Buffer`)
- where: packages/geom/src/typedArrayJson.ts:136 (tagAt) vs :160 (typedArrayReplacerWrapping)
- scenario: tagAt checks `tagTypedArray` before `toJSON`, so a `Buffer` (string tag `Uint8Array`) is tagged `u8` and revives as a Uint8Array. JSON.stringify applies `Buffer.prototype.toJSON` before the replacer runs, so the replacer receives `{type:'Buffer', data:[…]}`, writes it untagged, and it revives as a plain object. The same value saved through the two documented paths reads back as two different things.
- evidence: read
- severity: low
- size: line
- cause: tag check ordered before toJSON in one path only
- confidence: likely

## The `__raw` wrapper check counts keys that JSON drops, so an object holding `__raw` plus an undefined field revives as its inner value
- where: packages/geom/src/typedArrayJson.ts:90 (onlyRawKey, via misreadAsWritten)
- scenario: Take `{ __raw: 5, note: undefined }`, or a field holding a function. `Object.keys` gives two keys, so neither tagTypedArrays nor typedArrayReplacer wraps it. JSON writes `{"__raw":5}`, and reviveTypedArrays takes that for a wrapper and answers `5` instead of the object.
- evidence: read
- severity: low
- size: line
- cause: key count includes keys JSON omits (undefined/function/symbol values)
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

<!-- done: 5 findings, files read: 17 -->
