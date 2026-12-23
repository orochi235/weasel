## Refitting two samples can exceed the requested tolerance
- where: packages/geom/src/paths/fitRun.ts:92 (fitOne)
- scenario: The diagonal end tangents in the documented regression test for the two-sample run from (0,0) to (10,0) at tolerance 0.1 create two upward handles of vertical component 10/(3√2). The cubic midpoint is about 1.77 units from the run. Shorter handles could retain both tangent directions inside tolerance.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/fitRun.test.ts
- size: function
- cause: unchecked chord-third handles in the two-sample fallback
- confidence: sure

## Refitting a straight backtrack deletes the reversal
- where: packages/geom/src/paths/fitRun.ts:95 (fitOne)
- scenario: A sampled straight run with x coordinates 0, 8, 2, 10 and all y coordinates zero, with chord-aligned end tangents, passes withinLine at any positive tolerance. The refit emits one line from 0 to 10, losing the 8-to-2 retrace. The cubic path checks progression in both directions, but the straight fast path bypasses it.
- evidence: read
- severity: medium
- size: function
- cause: straight shortcut checks containment without sample order
- confidence: sure

## A redundant contour can punch a hole into a grown solid
- where: packages/geom/src/paths/growRegion.ts:74 (growRegion)
- scenario: Grow a 100-by-100 positive square and a disjoint 20-by-20 negative square containing a concentric 10-by-10 negative square by one unit. The source fills the entire smaller solid, including its center (winding -2). The global sign is positive, so the 20-by-20 contour grows and is reversed. The 10-by-10 contour has fill on both sides, receives the global sign, shrinks, and keeps its negative winding. Its remaining interior cancels the positive outer contour and makes a hole.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/contourSides.ts
- size: function
- cause: contours with fill on both sides enter the offset as edges
- confidence: sure

## Inside offsets flatten a backward tangent into a stationary endpoint
- where: packages/geom/src/paths/growOffset.ts:64 (offsetSeg)
- scenario: For the cubic with controls (0,0), (10,0), (20,10), (30,30), a left-side offset of 20 units has start derivative scale 1 - 20×(2/30) = -1/3. The true offset starts by moving backward. The offset code collapses the first handle onto the endpoint instead of following that derivative, including on the first piece after any number of subdivisions.
- evidence: read
- severity: low
- size: function
- cause: negative offset derivative scale is clamped to zero
- confidence: sure

## Fairing discards representable handle changes on a wide path
- where: packages/geom/src/paths/fairing.ts:65 (movedFar)
- scenario: For a path with local x around 10000 at the edited anchor, let the incoming and outgoing handles have lengths 1 and 1.08 and let the far controls lie equally far on the same side of the tangent. Fairing computes lengths near 1.039, correcting roughly a 17% curvature mismatch, but rolls back both edits as the local magnitude sets a movement threshold near 0.076. Each edit is about forty Float32 steps there.
- evidence: read
- severity: low
- size: function
- cause: coordinate tolerance overrides a significant relative handle change
- confidence: sure

## Joining coincident ends can discard the only corner shape
- where: packages/geom/src/paths/joinAnchors.ts:100 (joinSubpathEnds)
- scenario: Join a straight horizontal subpath ending at (10,0) to a straight vertical subpath starting at (10,0). Give the vertical start a nonzero corner radius and leave the horizontal end without one. The merged anchor retains the horizontal end and copies only the outgoing handle. The corner specification disappears, so the new elbow is sharp despite the surviving position having an authored corner shape.
- evidence: read
- severity: low
- size: function
- cause: coincident-end merge transfers the handle and drops the donor corner specification
- confidence: sure

## Kneading tests the unrounded anchor path instead of the rendered outline
- where: packages/geom/src/paths/kneadPath.ts:49 (kneadPath)
- scenario: Dab with a one-unit brush centered on the original corner of a large square with a ten-unit corner radius. The rounded outline is more than one unit away, but the unrounded anchor lies at the brush center and is translated, changing the rendered square where the brush never touched its outline.
- evidence: read
- severity: medium
- size: design
- cause: brush hit testing uses decoded controls before corner resolution
- confidence: sure

## Files read

packages/geom/src/paths/eulerSpiral.ts
packages/geom/src/paths/extremaAnchors.ts
packages/geom/src/paths/fairing.ts
packages/geom/src/paths/fitHandles.ts
packages/geom/src/paths/fitRun.ts
packages/geom/src/paths/growOffset.ts
packages/geom/src/paths/growRegion.ts
packages/geom/src/paths/handleEdits.ts
packages/geom/src/paths/joinAnchors.ts
packages/geom/src/paths/kneadPath.ts

<!-- done: 7 findings, files read: 10 -->
