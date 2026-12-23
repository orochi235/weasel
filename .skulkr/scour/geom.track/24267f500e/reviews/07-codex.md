## Perpendicular snapping misses a double root inside a quadratic
- where: packages/geom/src/snap/segmentFeatures.ts:43 (rootsOn)
- scenario: Use quadratic control points (0,0), (50,0), (100,100) and query (-1.6,56). The curve at t=0.2 is (20,4), and the vector from the query to it is perpendicular to the tangent (100,40). The dot product is a positive constant times (t-0.2)²(t+0.4), so the sampler returns no foot since 0.2 is between samples and the sign never changes.
- evidence: read
- severity: medium
- fix: packages/geom/src/snap/segmentFeatures.ts
- size: function
- cause: root isolation requires sign changes
- confidence: sure

## Open-path nearest ignores an endpoint extension when the bounded winner is interior
- where: packages/geom/src/track/path.ts:38 (pathShape)
- scenario: On M0 0 L10 0 L10 10 L-10 10, query (-5,0) with open true. The bounded nearest lies at (-5,10), so the method returns that interior fraction before testing the initial ray. at with open true reaches the query exactly at f=-0.125, which should win while distance still describes the bounded track.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/path.ts
- size: function
- cause: extension search gated by the bounded winner
- confidence: sure

## A pen lift makes nearest report a fraction whose station is on the other subpath
- where: packages/geom/src/track/path.ts:34 (pathShape)
- scenario: For M0 0 L50 0 M50 50 L100 50, nearest({x:50,y:50}) returns f=0.5 and distance zero. The measured path's station lookup takes the segment ending at the lift, so at(0.5) yields (50,0). trackRun and trackSlice recompute distance from that station and can report 50 for a point lying on the track.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/shape.ts, packages/geom/src/track/run.ts, packages/geom/src/track/slice.ts
- size: design
- cause: one scalar fraction represents two distinct stations
- confidence: sure

## Open nearest on a short elliptical arc does work proportional to the inverse sweep
- where: packages/geom/src/track/ellipse.ts:69 (lengthTable)
- scenario: On an ellipse with radii 100 and 50 and a 0.01-degree arc starting at the top, call nearest with open true for a point near the bottom. Converting the resulting offset near ±180 degrees to an unwrapped fraction takes roughly 4.6 million Simpson intervals, each with five speed evaluations. A narrow track under pointer input can stall the UI although the extension covers less than one revolution.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/ellipse.ts
- size: function
- cause: extension integration uses the bounded arc's panel width
- confidence: sure

## Track order follows the wrong end of a descending run
- where: packages/geom/src/track/place.ts:108 (placeAlongRun)
- scenario: Build a run over a right-to-left horizontal line from (100,0) to (0,0) with trackRun(shape, 1, 0). Reading order now starts at x=0 and reversed is false. With order 'track', align 'start' and a 10-pixel item, placement gives x=5 even though shape order starts at x=100 and should give x=95.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/place.ts
- size: line
- cause: mirroring ignores the sign of the run's span
- confidence: sure

## Runs count length beyond the shape while clamping their stations
- where: packages/geom/src/track/run.ts:72 (trackRun)
- scenario: Take a 100-pixel line and construct trackRun(shape, 0.75, 1.25). It advertises 50 pixels, but at(0.5) and at(1) both return the line's endpoint. An item laid 40 pixels into the run lands at x=100. The interval needs consistent clamp or extension semantics so the run's length matches the distance its stations cover.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/run.ts
- size: function
- cause: raw span paired with clamped shape stations
- confidence: sure

## Shifting a track treats a pen lift as traveled distance or a fold
- where: packages/geom/src/track/shift.ts:38 (shiftTrack)
- scenario: Shift the two horizontal subpaths in M0 0 L50 0 M0 50 L50 50 by five pixels. Sampling across the lift sees negative horizontal travel and returns null, although neither line bends. Moving the second subpath far to the right instead makes the gap increase the shifted length, even though a pen lift has no length on the original track.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/path.ts, packages/geom/src/track/shape.ts
- size: design
- cause: length table assumes adjacent stations are connected
- confidence: sure

## Shifted-curve nearest projects to the wrong curve
- where: packages/geom/src/track/shift.ts:92 (shiftTrack)
- scenario: Shift an ellipse with radii 100 and 50 outward by 10 pixels. Query nearest at the shifted point whose source parameter is 45 degrees plus a small tangent displacement. Projecting to the base ellipse and reusing its fraction puts the result at a different point from projecting to the shifted ellipse, because their curvatures differ. The returned fraction and distance therefore disagree with the actual shifted nearest.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/shift.ts
- size: function
- cause: reuses the source curve's projection
- confidence: likely

## The JSON replacer misses tag collisions created by a child's toJSON
- where: packages/geom/src/typedArrayJson.ts:169 (typedArrayReplacerWrapping)
- scenario: Stringify {__ta:'u8', data:{toJSON(){return [14,21]}}} with typedArrayReplacer and read the parsed result with reviveTypedArrays. The parent is checked before JSON calls the child's toJSON, so it escapes wrapping and revives as Uint8Array. The reader should preserve the caller's serialized object, as the tagTypedArrays path does.
- evidence: read
- severity: medium
- fix: packages/geom/src/typedArrayJson.ts
- size: design
- cause: tag collision tested before child serialization
- confidence: sure

## The prewalk changes boxed scalar metadata into objects
- where: packages/geom/src/typedArrayJson.ts:145 (tagAt)
- scenario: With metadata {title:new String('roads'), width:new Number(5)}, JSON.stringify with typedArrayReplacer writes a string and a number. JSON.stringify(tagTypedArrays(metadata)) writes an object mapping character indices for title and an empty object for width, changing metadata even though it contains no typed arrays.
- evidence: read
- severity: low
- fix: packages/geom/src/typedArrayJson.ts
- size: function
- cause: object copy bypasses JSON scalar unboxing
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

<!-- done: 10 findings, files read: 17 -->
