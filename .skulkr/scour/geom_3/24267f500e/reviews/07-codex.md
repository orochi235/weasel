# geom.part2_1 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered nearest-point queries, path hit tests, outline spans, output-grid rounding, overlay placement, and polygon and polynomial helpers.

## An empty rectangle stroke span can register a hit at its corner

Low severity. Confirmed by source inspection in `packages/geom/src/outlineSegments.ts` at `someRectEdge` and `packages/geom/src/pathHitTest.ts` at `strokeHitTest`. The end of a rectangle edge and the start of its successor are the same point. A span between those representations keeps zero length on both edges, but the early-out checks for equal segment indices and therefore allows both zero-length segments through. The distance test treats those segments as a point and can report a hit near the corner of a stroke with no visible span. Skip every zero-length edge interval before testing distance.
