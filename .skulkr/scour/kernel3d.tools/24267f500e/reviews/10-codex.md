## A replaced LOD record can leave snapping on the old view's exclusions
- where: packages/kernel3d/src/snap/session3d.ts:202 (offeringOf)
- scenario: Replace the world's LOD record during an active snap session with a fresh record that has completed the same number of walks but folds a different group. Both records can have generation 1. The session keeps excluding the old group and passes sources a drawnAs callback bound to the old record, so the new view's visible targets and snap targets disagree.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: generation compared across record identities
- confidence: sure

## A coplanar bounded face never shows its mark
- where: packages/kernel3d/src/snap/session3d.ts:229 (candidatesOf)
- scenario: Register a source offering a bounded rectangular face with an outline mark and drag a probe across the face in its supporting plane. A probe landing inside the rectangle satisfies the bounded target, but the parallel-plane filter removes it before the resolver can include it in the satisfied marks. The same source shows its outline when the probe reaches the face from a transverse direction.
- evidence: read
- severity: low
- fix:
- size: line
- cause: bounded loci treated as infinite planes
- confidence: sure

## The box source yields non-finite corners and edges for an unbounded floor
- where: packages/kernel3d/src/snap/sources.ts:65 (boxLoci)
- scenario: Use boxSnapSource with the unbounded floor bounds from sources.test.ts, with x and z spanning negative to positive infinity. A point probe at ground level with unlimited reach passes the whole-box check and the corner checks. Collection emits points at infinity, an edge with an infinite direction, and a center containing NaNs. An unbounded floor has no such corners or center, and its usable features need finite anchors and directions.
- evidence: read
- severity: low
- fix:
- size: function
- cause: box decomposition assumes finite endpoints
- confidence: sure

## Suspending snapping changes the constrained direction's landing with no targets present
- where: packages/kernel3d/src/snap/session3d.ts:95 (createSession3d)
- scenario: In an empty 3D scene, use a point gesture constrained to a ground axis and drag diagonally at an oblique camera angle. With snapping active, resolveSnap picks the constrained point using its screen metric. With snapping suspended, nearestOnFlat picks it in world distance. The same pointer and axis constraint can therefore land at two different positions even with zero snap sources.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: suspension bypasses the resolver's input metric
- confidence: sure

## An ongoing camera drag can undo a synchronous restore of an earlier camera
- where: packages/kernel3d/src/tools.ts:65 (cameraStepper)
- scenario: With a synchronous camera dep, orbit to camera A and save that immutable camera value, then orbit farther to B. Restore the saved A through the dep before the next move. A is still the first element of written at that point, so the next drag sample treats it as an outstanding gesture write and computes from the original drag baseline. The camera jumps back toward B instead of continuing from the restored A.
- evidence: read
- severity: low
- fix:
- size: function
- cause: acknowledged camera writes remain eligible as pending
- confidence: sure

## Files read

packages/kernel3d/src/snap/session3d.ts
packages/kernel3d/src/snap/sources.ts
packages/kernel3d/src/testScene.ts
packages/kernel3d/src/toolSets.ts
packages/kernel3d/src/tools.ts
packages/kernel3d/src/world.ts

<!-- done: 5 findings, files read: 6 -->
