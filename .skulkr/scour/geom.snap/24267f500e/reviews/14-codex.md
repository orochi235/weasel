## A Bézier segment that doubles back offers a false perpendicular
- where: packages/geom/src/snap/segmentFeatures.ts:84 (perpendicularTsFrom)
- scenario: Draw toward the turn of the quadratic with points (0,0), (20,0), (0,0) from an origin of (0,0). The root at t=0.5 offers (10,0) as a perpendicular because the derivative vanishes there. The stroke lies on the horizontal axis on both sides of the turn, so the proposed horizontal connector meets it head-on. With tangent snapping enabled, the same zero derivative can offer a false tangent from (10,10).
- evidence: read
- severity: medium
- size: function
- cause: contact tests accept a zero velocity as any direction
- confidence: sure

## A trial behind the camera ends the perspective search before it tries a closer visible point
- where: packages/geom/src/snap/screenMetric.ts:96 (settle)
- scenario: Project (x,y,z) to (100x/z,100y/z) for positive camera depth, with the origin probe, raw move (-10,10,10), and a bounded target on the line (1,0,z) with depth from -10 to 100. The first linearized solve chooses a depth near -0.5, inside the span but behind the camera. The loop returns the world-nearest point (1,0,10), whose screen gap is about 149 px. The visible endpoint (1,0,100) has the smallest screen gap, about 142 px.
- evidence: read
- severity: medium
- size: function
- cause: a non-finite trial terminates the search
- confidence: sure

## An excluded origin hides a second stroke point tied for nearest
- where: packages/geom/src/snap/pathSnap.ts:267 (findPathSnaps)
- scenario: Use the arch M0 0 C0 20 20 20 20 0, scale { x: 0, y: 1 }, and enable only nearest. Put the origin at the arch's left crossing of y=5 and probe one unit above it in x at the same y. Both crossings are zero screen pixels from the probe. The left one wins the world-distance tie, then offer discards it as the origin. The result is empty even though the right crossing is eligible and in range.
- evidence: read
- severity: low
- size: function
- cause: origin filtering runs after segment minimization
- confidence: sure

## A required guide can win without the result lying on it
- where: packages/geom/src/snap/resolve.ts:220 (extend)
- scenario: In a 2D identity view, start at (1000,0) with the origin probe and two target guides, y=0 first and y=0.0000005x required second. Both are in reach. The angular cutoff treats the guides as coincident through the origin and gives the combination the first guide's flat. Pruning drops the first guide but leaves that flat and the move (1000,0) in place. The combination beats the required guide on its own by claiming zero displacement. The returned move misses its only member by 0.0005 world units, and satisfied omits it at the default tolerance of 0.000001.
- evidence: read
- severity: medium
- fix: packages/geom/src/snap/flat.ts
- size: function
- cause: angular rank truncation substitutes one locus for two without checking residual at the solution
- confidence: sure

## A bounded solve can pass its within check and return a point outside within
- where: packages/geom/src/snap/boundedSpan.ts:132 (unitSpan)
- scenario: Use a flat at (0,0) with directions (1,0) and (1,0.0000005), ranges [0,10] and [10,20], and within equal to the x-axis. Every point represented by the ranges has y at least 0.000005, five times the default tolerance. The solve flattens both directions onto the x-axis and accepts a point at zero miss. Reconstruction uses the original directions and returns a point outside the permitted tolerance.
- evidence: read
- severity: low
- size: function
- cause: feasibility and reconstruction use different directions
- confidence: sure

## Files read

packages/geom/src/snap/boundedSpan.ts
packages/geom/src/snap/flat.ts
packages/geom/src/snap/minNorm.ts
packages/geom/src/snap/pathSnap.ts
packages/geom/src/snap/quadrants.ts
packages/geom/src/snap/resolve.bench.ts
packages/geom/src/snap/resolve.ts
packages/geom/src/snap/screenMetric.ts
packages/geom/src/snap/segmentFeatures.ts
packages/geom/src/snap/stepLine.ts

<!-- done: 5 findings, files read: 10 -->
