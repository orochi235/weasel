# geom.booleans_1 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered polygon conversion, arrangement cuts, contour parsing, curve classification, and face reconstruction.

## Coincident closed curve edges cannot distinguish opposite traversal by their endpoints

Low severity. Confirmed by source inspection in `packages/geom/src/booleans/curveEdges.ts` at `cutEdges` and `packages/geom/src/booleans/curveOverlap.ts` at `mergeCoincident`. The cutter can retain a curve edge that starts and ends at one vertex. When two such edges coincide, merging records their relative direction solely by comparing their start vertex IDs. An oppositely traversed loop therefore contributes the same sign as a forward loop. For oppositely wound loops in one operand this can make the curve classifier reject the cut and lose the curve-preserving result. Compare traversal along the geometry when the endpoints cannot determine direction.
