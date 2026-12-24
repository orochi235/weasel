## Canceled fill contours still register as point hits
- where: packages/geom/src/pathHitTest.ts:89 (pathContainsPoint)
- scenario: Build two identical closed 10 by 10 squares in an evenodd path. A point on their shared left edge returns true before parity is evaluated, though the fill cancels completely. The same shortcut gives fillMeets a false positive for a query rectangle outside the square with one corner on that edge, bypassing its resolved-ring check.
- evidence: read
- severity: medium
- size: function
- cause: authored-edge shortcut before fill resolution
- confidence: sure

## An explicitly closed two-point run loses its closure in flatRuns
- where: packages/geom/src/pathSubpaths.ts:105 (flatten)
- scenario: Build M0 0 L10 0 Z. flatRuns reports closed false despite the explicit Z. The untrimmed outline walker visits only the outward segment, while the span walker and length table include the return segment, which can be selected by a span entirely on segment 1.
- evidence: read
- severity: low
- fix: packages/geom/src/outlineSegments.ts
- size: function
- cause: one closure flag serves both fill eligibility and authored closure
- confidence: sure

## Trimmed curve hits can lose the exact start or end at a chord boundary
- where: packages/geom/src/outlineSegments.ts:59 (someSegment)
- scenario: Build M0 0 Q-10 1 10 0 and stroke-test the span from t=0.2 to t=0.8 with flattenTolerance 100. The coarse chord runs from (0,0) to (10,0), and the true head (-2.8,0.32) projects before it, clamping its polyline length to zero. The strict start comparison uses (0,0) as the first tested endpoint, so a narrow stroke misses the exact head it promises to include. The corresponding tail comparison drops an off-chord tail projected exactly to the end of a chord.
- evidence: read
- severity: medium
- size: function
- cause: strict length comparisons discard exact endpoints at projected boundaries
- confidence: sure

## A line query can cross a hole and still count as wholly contained
- where: packages/geom/src/pathHitTest.ts:165 (fillContains)
- scenario: Build an evenodd donut with outer square [0,10]² and inner square [4,6]². Call pathContainsRect with {x:2,y:5,width:6,height:0}. Both ends are filled, the query has no open interior for segmentEnters to detect, and interiorPoint is null. The call returns true although the middle of the line lies in the hole. The rect utilities document zero-size rects as line and point queries.
- evidence: read
- severity: medium
- size: function
- cause: containment checks only vertices for regions with empty interior
- confidence: sure

## Changing the default open fill can leave containment using old boundary rings
- where: packages/geom/src/pathHitTest.ts:169 (fillContains)
- scenario: Under nonzero, build a closed outer square [0,20]², a same-direction closed inner square [4,6]², and an opposite-direction open inner square [12,14]². Leave openFill unset. Set the default to none and ask whether the path contains the rect [2,18]². The closed inner contour triggers the resolved-ring cache and the result is true. Set the default to close and repeat with the same path and tolerance. The open contour now cuts a hole, but the cached rings still have only the outer boundary, so the result stays true.
- evidence: read
- severity: medium
- fix: packages/geom/src/resolvedFill.ts
- size: function
- cause: resolved ring cache omits effective open-fill rule
- confidence: sure

## Files read

packages/geom/src/niceStep.ts
packages/geom/src/openFill.ts
packages/geom/src/outlineSegments.ts
packages/geom/src/outputGrid.ts
packages/geom/src/path.ts
packages/geom/src/pathHitTest.ts
packages/geom/src/pathSubpaths.ts
packages/geom/src/pbt.fixture.ts
packages/geom/src/place.ts
packages/geom/src/points.ts
packages/geom/src/points2.ts
packages/geom/src/polyRoots.ts
packages/geom/src/polyline.ts

<!-- done: 5 findings, files read: 13 -->
