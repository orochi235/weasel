# geom.tessellate — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered fill triangulation, ring nesting, crossing resolution, polyline extraction, curve positions, and trimming.

## A curve that opens a path implicitly can be located on the wrong span

Low severity. Confirmed by source inspection in `packages/geom/src/tessellate/polyline.ts` at `extractPolygon` and `packages/geom/src/tessellate/atCurve.ts` at `anchorIndices`. For a path that starts with a curve command, extraction assigns anchor index zero to both the implied start and the first explicit endpoint. The interior samples consequently also carry equal anchor IDs. The curve-position mapper uses equal IDs to identify segment boundaries and treats those interior samples as boundaries. A position along the first curve can then map to a short subdivision instead of the full curve, misplacing a stroke trim or outline point. Segment boundaries need a representation that distinguishes the implied endpoint from interior samples.
