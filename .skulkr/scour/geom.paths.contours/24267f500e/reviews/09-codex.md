## Bending a shape edge that ends at a spine corner skips the corner join
- where: packages/geom/src/paths/bendWarp.ts:121 (cutsOf)
- scenario: Stretch a rectangle along an L-shaped spine with equal legs and put a collinear anchor halfway across one horizontal edge. The spine break lands at the anchor and is excluded from both adjacent segments' break lists. The edge fit runs into a sample on the other normal instead of joining the offset legs at the miter, so subdividing a straight edge changes the bent outline.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/bendAlongPath.ts
- size: design
- cause: break joins handled only inside source segments
- confidence: sure

## Two crossings of a spine break inside one sample interval go undetected
- where: packages/geom/src/paths/bendWarp.ts:116 (cutsOf)
- scenario: Bend the shape `M0 0 Q10 0 2 0 M0 10 L2 10` with natural fit and baseline 1 along `M0 0 L5.553 0 L5.553 20`. The first segment reaches station 5.5556 near t=5/9 and crosses the elbow twice. With default tolerance it gets seven uniform intervals, and the samples at 3/7 and 4/7 both lie below 5.553. Neither crossing is split, so the offset edge misses the excursion onto the outgoing normal.
- evidence: read
- severity: low
- fix:
- size: function
- cause: station assumed monotonic between uniform samples
- confidence: sure

## Two distant probes can reverse the outside of a narrow contour
- where: packages/geom/src/paths/contourSides.ts:95 (filledSideAt)
- scenario: Put a rectangle spanning x=0..1000 and y=0..0.01 beside another spanning x=400..600 and y=-0.2..-0.005. Start the first rectangle with its top edge going right. At its midpoint, the probes at distances 0.1 and 0.01 are liable to select the neighboring rectangle or its boundary. With the first rectangle shortened in height to 0.008, both positive probes land in the neighbor and both negative probes land beyond the first rectangle. The helper returns the reversed side before checking 0.001, where only the first rectangle fills the probe.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: early agreement between nonlocal probes
- confidence: sure

## Files read

packages/geom/src/paths/arcRun.ts
packages/geom/src/paths/bendAlongPath.ts
packages/geom/src/paths/bendSegment.ts
packages/geom/src/paths/bendWarp.ts
packages/geom/src/paths/bounds.ts
packages/geom/src/paths/boundsOfPaths.ts
packages/geom/src/paths/boxPairs.ts
packages/geom/src/paths/builder.ts
packages/geom/src/paths/compose.ts
packages/geom/src/paths/contourSamples.ts
packages/geom/src/paths/contourSides.ts
packages/geom/src/paths/cornerCarry.ts
packages/geom/src/paths/cornerOffset.ts
packages/geom/src/paths/cornerRestore.ts
packages/geom/src/paths/cornerSegments.ts

<!-- done: 3 findings, files read: 15 -->
