# geom.paths.part1_2 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered arc runs, path bending, bounds, path building and composition, and corner expansion and restoration.

## Bending along a disconnected spine draws geometry across its gaps

Medium severity. Confirmed by source inspection in `packages/geom/src/paths/bendAlongPath.ts` at `bendAlongPath` and `appendBent`, and `packages/geom/src/paths/pathMeasure.ts` at `measurePath`. The measured distance advances from one subpath to the next without assigning any distance to the gap, so the mapped point jumps at a subpath boundary. When a source edge spans that boundary, the warp fits its samples as one continuous run. The resulting curve can bridge empty space between unrelated spine subpaths. Detect discontinuous spines and either split the result at those boundaries or reject the unsupported geometry.
