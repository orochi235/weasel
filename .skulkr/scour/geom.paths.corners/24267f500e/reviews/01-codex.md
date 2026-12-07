# geom.paths.part1_3 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered corner shapes and expansion, crossings, cubic contours and curvature, and drape measurement.

## The drape preview fills the gap between distant selected anchors

Medium severity. Confirmed by source inspection in `packages/geom/src/paths/drape.ts` at `measureAnchorPath` and `drapeBand`. A straight segment has only two samples, one at each endpoint. When both endpoints are selected, both samples are in range and the band connects them even if the segment is longer than twice the radius. The preview then shows the entire edge as affected, although the midpoint is beyond the radius of either anchor. Split sample intervals wherever the selected anchors' radius intervals leave a gap.

## Superellipse point sampling can miss the requested start

Low severity. Confirmed by source inspection in `packages/geom/src/paths/cornerShape.ts` at `cornerShapePoint` and by checking the unit-coordinate arithmetic in Node. At fraction zero the sampler raises the floating-point cosine of π/2, a small positive number, to the exponent `2 / n`. At a finite corner parameter of 10, that coordinate evaluates to about 0.93 instead of zero, putting the sample far from the documented start. Return the supplied endpoints directly at fractions zero and one.
