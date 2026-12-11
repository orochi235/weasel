# stroke_2 single-pass review

Reviewed Weasel main at `5b3525567b6e4139329653e2fd28697547e90a88`. The static pass focused on dash phase and seam handling, built-in marker outlines, and stroke-to-path conversion.

## Findings

- **Marker circle tessellation now scales with radius and tolerance.** `packages/stroke/src/strokeMarkerShapes.ts:61` computes a segment count and preserves a 32-segment minimum. This supersedes the earlier fixed-count finding.
- **Several earlier dash seam findings no longer match main.** `packages/stroke/src/tessellate/dash.ts:202` leaves a closing run for seam handling, and line 223 handles a terminal zero-length dash unless the start already drew that dot.

No new distinct finding confirmed in this pass.
