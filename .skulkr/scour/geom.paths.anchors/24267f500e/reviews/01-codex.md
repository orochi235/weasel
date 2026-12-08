# geom.paths.part1_1 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered anchor decoding, brush selection, anchor editing and field entry, symmetry, and provenance remapping.

## A closed curve with one anchor cannot be picked or split as a segment

Medium severity. Confirmed by source inspection in `packages/geom/src/paths/anchors.ts` at `foldClosingCurve`, `anchorsToPath`, and `segmentEnds`. A cubic that returns to its start before closing decodes to one anchor with two handles. It re-encodes as a curved loop, but the closing-segment lookup requires at least two anchors. Consequently `nearestSegmentT` skips the visible loop and `insertAnchorOnSegment` rejects it. Recognize the closing segment when a single anchor has handles that form a curve.
