## Tangent snapping misses an inflection tangent between samples
- where: packages/geom/src/snap/segmentFeatures.ts:43 (rootsOn)
- scenario: A cubic with x=100t and y=100(t−0.3)³ has a horizontal tangent through the outside point (0,0) at t=0.3. The tangent equation is proportional to (t−0.3)²(2t+0.3), so the root falls between samples without a sign change and is omitted.
- evidence: read
- severity: medium
- fix: packages/geom/src/snap/segmentFeatures.ts
- size: function
- cause: sign-change-only root isolation
- confidence: sure

## Open path projection can miss the closest straight continuation
- where: packages/geom/src/track/path.ts:38 (pathShape.nearest)
- scenario: Query (−50,40) with open enabled on M0 0 L100 0 L100 40 L0 40 L0 100. The finite projection is the interior vertex (0,40). The start continuation has distance 40, versus 50 at that vertex, and its fraction should be negative.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/path.ts
- size: function
- cause: ray projection gated on finite-path winner
- confidence: sure

## Shifted paths count pen lifts as drawable length
- where: packages/geom/src/track/shift.ts:39 (shiftTrack)
- scenario: Shift M0 0 L10 0 M100 0 L110 0 by 5. Both horizontal segments retain their original lengths and the pen lift still spans 90 px, but the shifted length table includes that lift and reports 110 px instead of 20. With the subpaths ordered right to left while each still runs rightward, the same check rejects the shift as a fold.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/shift.ts
- size: design
- cause: continuity assumed across subpaths
- confidence: sure

## Shifted nearest can select the wrong branch
- where: packages/geom/src/track/shift.ts:92 (shiftTrack.nearest)
- scenario: Shift M0 0 L100 0 M100 100 L200 100 by +20 and query (95,40). The base selects (95,0), whose shifted point is (95,−20), distance 60. The shifted second subpath has points near (100,80), about 40 px away.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/shift.ts
- size: function
- cause: projection on base reused after offset
- confidence: sure

## Narrow ellipse arcs make ordinary open projections disproportionately expensive
- where: packages/geom/src/track/ellipse.ts:69 (lengthTable)
- scenario: Project a pointer on the far side of a 200-by-100 ellipse onto a track spanning 0 to 0.01 degrees with open enabled. The open search can return an offset close to 180 parameter degrees, and lengthTo integrates it in panels sized from the tiny track sweep. This performs over a million Simpson intervals in one pointer update, and shortening the arc increases that work without changing the circumference being measured.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/ellipse.ts
- size: function
- cause: extrapolated integration resolution tied to sweep
- confidence: sure

## A zero-width slice of a vertical line loses its orientation
- where: packages/geom/src/track/slice.ts:18 (trackSlice)
- scenario: Slice a line from (0,0) to (0,100) at from=to=0.5 to keep a single attachment station. The point is correct, but the coincident endpoints rebuild a line heading right, so items placed there rotate away from the vertical orientation of the source station.
- evidence: read
- severity: low
- fix: packages/geom/src/track/slice.ts
- size: line
- cause: zero-length line reconstruction discards frame
- confidence: sure

## Path nearest returns a fraction that jumps to the opposite side of a pen lift
- where: packages/geom/src/track/path.ts:34 (pathShape.nearest)
- scenario: On M0 0 L10 0 M100 0 L110 0, query (100,0). The measured nearest returns distance zero and s=10, but pathShape.at(0.5) chooses the preceding subpath's endpoint (10,0). A control snapping by that fraction lands 90 px from the query.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/path.ts, packages/geom/src/track/shape.ts
- size: design
- cause: a pen lift has two stations at one scalar fraction
- confidence: sure

## Track order lays items backward on descending input ranges
- where: packages/geom/src/track/place.ts:108 (placeAlongRun)
- scenario: Create a run on a rightward line with from=0.8, to=0.2 and side='path'. The run reads from 0.2 toward 0.8, but its reversed flag is true because it reads from the supplied to toward from. With order='track' and align='start', the first item is then placed near 0.8 and subsequent items go toward 0.2, against the shape's direction.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/place.ts
- size: line
- cause: endpoint ordering flag treated as shape direction
- confidence: sure

## The replacer can turn a user object into a typed array after its child serializes
- where: packages/geom/src/typedArrayJson.ts:170 (typedArrayReplacerWrapping)
- scenario: Stringify {__ta:'u8', data:{toJSON:()=>[1,2]}} using typedArrayReplacer, then parse and revive. The parent check sees an object in data, so it writes no wrapper. Stringify subsequently calls data.toJSON, and revive converts the resulting user record into Uint8Array. tagTypedArrays sees the child's serialized value before testing the parent and preserves the record.
- evidence: read
- severity: medium
- fix: packages/geom/src/typedArrayJson.ts
- size: function
- cause: reserved-shape check precedes child serialization
- confidence: sure

## The copying serializer turns boxed primitives into records
- where: packages/geom/src/typedArrayJson.ts:145 (tagAt)
- scenario: Serialize { opacity: new Number(0.5) } using tagTypedArrays and then JSON.stringify. The copy turns the boxed opacity into {}, while JSON.stringify with typedArrayReplacer writes 0.5. Boxed strings similarly become character-indexed records.
- evidence: read
- severity: low
- fix: packages/geom/src/typedArrayJson.ts
- size: function
- cause: JSON primitive unboxing omitted
- confidence: sure

## Editing an arc spec changes its SVG and slice metadata while its stations retain their original sweep
- where: packages/geom/src/track/arc.ts:60 (arcShape)
- scenario: Build a clockwise quarter circle with radius 100, then change the original spec's radius to 200 while preparing another track. The existing shape still places stations at radius 100, but trackShapeD reads radius 200 and emits a different circular arc through those endpoints. ellipseShape retains its spec the same way, so the equivalent radius edit also changes its output.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/arc.ts, packages/geom/src/track/ellipse.ts
- size: function
- cause: live input metadata paired with captured geometry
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
<!-- done: 11 findings, files read: 17 -->
