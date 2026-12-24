## Replacing a guide with a different ID leaves the original guide in the store
- where: packages/guides/src/guides/ops.ts:55 (createReplaceGuideOp)
- scenario: With guide A in the store, call the typed move factory with A as `from` and a copy with ID B as `to`. Applying the move leaves A and adds B. The signature allows this pair even though the op's documented replacement contract requires a shared ID.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/ops.ts
- size: design
- cause: the two arguments carry independent IDs
- confidence: sure

## Guide endpoint ticks disappear while still inside the viewport
- where: packages/guides/src/guides/layer.ts:99 (createGuidesLayer)
- scenario: Pan a 1px vertical guide with a span whose endpoints are on screen until its projected x is −2px. Its default 6px ticks still reach x=1px, but the layer rejects the entire guide at x < −1px. The same cutoff applies to the y axis.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/layer.ts
- size: line
- cause: viewport culling excludes tick reach
- confidence: sure

## An overlapping box can hide a valid equal-spacing snap
- where: packages/guides/src/guides/alignment/spacing.ts:110 (spacingOffers)
- scenario: With x-only translation and tolerance 5, move a box at x=102..122, y=0..100. Put a left neighbor at x=60..80, y=0..30 and an overlapping target at x=90..105, y=60..90. Add a pair with a 20-unit reference gap at y=200..220. Moving left 2 would reproduce that gap beside the left neighbor in its clear strip. Candidate generation picks x=105 as the left edge to space against because it is nearer the moving box's center. It only offers the +23 move, which is out of reach. The final own-gap check would use the x=80 neighbor at the missed placement.
- evidence: read
- severity: medium
- fix: packages/guides/src/guides/alignment/spacing.ts
- size: function
- cause: candidate generation and validation use different neighbor eligibility
- confidence: sure

## A flat target can occupy a measured gap without invalidating it
- where: packages/guides/src/guides/alignment/spacing.ts:32 (hitsStrip)
- scenario: Measure horizontal gaps between three horizontal line bounds at y=5 occupying x=0..10, x=5..25 and x=30..40. The first and last are chosen as neighbors because the middle line starts before the first ends. The middle line covers x=10..25 of their supposed gap. The shared strip is y=5..5 and the strict cross-axis tests reject the middle line as a blocker. The returned 10..30 gap crosses an occupied part of the row.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/alignment/spacing.ts
- size: function
- cause: strip intersection ignores coincident flat ranges
- confidence: sure

## Gap measurement discards different strips with the same marker
- where: packages/guides/src/guides/alignment/spacing.ts:67 (measureGapSpans)
- scenario: Place two nested rectangles at x=0..10 with y ranges 0..40 and 10..30, and repeat at x=30..40. The measured markers for the wide and narrow strips both run from x=10 to x=30 at y=20. If the narrow left rectangle comes first, deduplication keeps its y=10..30 strip and drops y=0..40. A moving box at x=15..25, y=32..38 then treats the gap as a usable reference. Reordering the same targets to start with the wide left rectangle causes that reference to be excluded, as it should be.
- evidence: read
- severity: medium
- fix: packages/guides/src/guides/alignment/spacing.ts
- size: function
- cause: marker equality discards geometry used to reject occupied references
- confidence: sure

## Parallax guide bounds use camera zoom for screen-width strokes
- where: packages/guides/src/guides/alignment/sceneBounds.ts:53 (worldBoundsOf)
- scenario: Pass camera scale 2 and a plane map for a layer with zoom tracking 0. A 4px screen-width stroke on that layer is drawn at the plane's scale 1. The reader measures a 1-unit outset per side in plane space using the camera scale, then divides it by the plane map's scale 2. When projected back to the screen the bounds extend only 1px per side instead of 2px. Sibling alignment targets can therefore snap a pixel inside the visible stroke.
- evidence: read
- severity: medium
- fix: packages/guides/src/guides/alignment/sceneBounds.ts
- size: function
- cause: stroke measurement does not use the node's effective view scale
- confidence: sure

## A resize can snap to a gap that exists only on its fixed side
- where: packages/guides/src/guides/alignment/spacing.ts:122 (spacingOffers)
- scenario: Resize only the right edge of x=30..78, y=0..100 with tolerance 5. The left neighbor x=0..10, y=0..30 gives a fixed gap of 20. The right neighbor x=100..110, y=60..90 is partly separated by a blocker x=50..85, y=60..90. A remote pair supplies a 20-unit reference gap. The offer moves the right edge to 80 even though the intended gap to x=100 crosses the blocker. Validation sees the unchanged left gap and the remote reference and accepts the move without any equal gap on the moving side.
- evidence: read
- severity: medium
- fix: packages/guides/src/guides/alignment/spacing.ts, packages/guides/src/sources/spacing.ts
- size: design
- cause: resize validation loses which side the offer was meant to space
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
