## Resizing past a nearby sibling's midpoint cutoff loses a valid spacing snap
- where: packages/guides/src/guides/alignment/spacing.ts:114 (spacingOffers)
- scenario: On a shared row, the fixed left neighbor occupies x=-20…-10, the resizing box x=0…40, and the right neighbor x=19…29. With the max edge moving and tolerance 32, shrinking the box's right edge to x=9 would leave two gaps of 10. The right neighbor starts before the box midpoint x=20 and is discarded, so the valid resize is never offered.
- evidence: read
- severity: medium
- size: function
- cause: resize neighbor search uses the translating box's midpoint
- confidence: sure

## Editing a returned spacing marker corrupts later matches
- where: packages/guides/src/guides/alignment/spacing.ts:226 (referenceGaps)
- scenario: Match a moving rectangle against a row of boxes with a reference gap of 10. A caller offsets the returned marker's mutable at coordinate to place its annotation on a separate row. A subsequent match with the same target coordinates reads the modified marker from the shared cache and returns its displaced position.
- evidence: read
- severity: medium
- size: line
- cause: mutable public gap objects alias the measurement cache
- confidence: sure

## A collinear line can block a gap that is still measured as visible
- where: packages/guides/src/guides/alignment/spacing.ts:32 (hitsStrip)
- scenario: Measure horizontal gaps for line boxes A at x=0…10 and B at x=30…40 on y=5, with another line at x=5…20 on the same row. The third line overlaps A and is therefore ineligible as A's next neighbor. It blocks x=10…20 of the A-to-B gap, but the strict cross-axis comparisons reject the coincident zero-height intervals and the full x=10…30 gap is reported.
- evidence: read
- severity: low
- size: function
- cause: occupancy uses strict interval overlap for degenerate spans
- confidence: sure

## Guide ticks disappear while they still extend into the canvas
- where: packages/guides/src/guides/layer.ts:99 (createGuidesLayer)
- scenario: At unit zoom, a vertical guide projects to x=-2 and its span endpoints project to y=20 and y=80. The default six-pixel ticks would extend to x=1, but the layer drops the entire path at x<-1. Horizontal guides have the same problem at the top and bottom edges.
- evidence: read
- severity: low
- size: function
- cause: culling ignores the crosswise extent of endpoint ticks
- confidence: sure

## A pre-apply inverse can restore a different guide ID from the one the move writes
- where: packages/guides/src/guides/ops.ts:55 (createReplaceGuideOp)
- scenario: A caller constructs a move with its saved guide A as from and a newly constructed guide B as to, with different IDs. The signature accepts the pair. Taking the inverse before apply, applying the move, and applying that inverse leaves B in the store and only rewrites A. The API describes a move of one ID and should make that invariant enforceable.
- evidence: read
- severity: low
- size: design
- cause: one move accepts two independently specified IDs
- confidence: sure

## The guide list can change without notifying its subscribers
- where: packages/guides/src/guides/useGuides.ts:48 (getGuides)
- scenario: A caller pushes a newly imported guide into the mutable array returned by getGuides(). The snap source's next read sees the guide immediately, but the hook schedules no render and emits no change for the overlay. Both exposed lists are writable aliases of the store's internal state.
- evidence: read
- severity: medium
- size: design
- cause: the live state array escapes through a mutable public type
- confidence: sure

## Pixel strokes are measured at the wrong zoom on parallax planes
- where: packages/guides/src/guides/alignment/sceneBounds.ts:53 (worldBoundsOf)
- scenario: With camera zoom 2, a zoom-locked parallax layer draws at scale 1. A caller supplies camera scale 2 and the layer's plane map. A sibling with a centered 4 px stroke gets a 1-plane-unit outset, which renders as 1 px in the plane. The actual stroke extends 2 px, so sibling alignment and spacing target a box narrower than the painted shape.
- evidence: read
- severity: medium
- size: function
- cause: stroke measurement uses camera zoom before lifting plane coordinates
- confidence: sure

## Files read

packages/guides/src/guides/alignment/derive.ts
packages/guides/src/guides/alignment/finite.ts
packages/guides/src/guides/alignment/index.ts
packages/guides/src/guides/alignment/match.ts
packages/guides/src/guides/alignment/sceneBounds.ts
packages/guides/src/guides/alignment/spacing.ts
packages/guides/src/guides/alignment/types.ts
packages/guides/src/guides/index.ts
packages/guides/src/guides/layer.ts
packages/guides/src/guides/ops.ts
packages/guides/src/guides/sameGuide.ts
packages/guides/src/guides/types.ts
packages/guides/src/guides/useGuides.ts

<!-- done: 7 findings, files read: 13 -->
