# core_1 review

Reviewed Weasel `main` at `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`.

## Pass 1

Reviewed provider composition, the generated icon entry, and affordance painting, hit testing, path anchors, and public types. One finding from static inspection.

### Low — A point affordance can paint a square whose inward half cannot be grabbed

`packages/core/src/affordances/hitAffordanceRegions.ts` clips the point region's hit extents to the outward side when its corner belongs to a small body. The square paint path in `composeAffordanceLayer.ts` reads the same frame but uses only the center and angle, drawing the entire square at the configured size. For an affordance with square paint and a small-body corner region, a pointer on the visible inward half can miss the handle and fall through to another target.
