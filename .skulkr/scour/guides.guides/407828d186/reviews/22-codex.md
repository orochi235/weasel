## Spanned guide ticks disappear while still inside the viewport
- where: packages/guides/src/guides/layer.ts:99 (createGuidesLayer)
- scenario: At unit zoom with default 6 px ticks and 1 px stroke, a vertical guide at screen x = -2 with an endpoint in the viewport has a tick reaching x = 1. The guide is culled entirely. The horizontal branch likewise drops ticks at y = -2.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: culling margin ignores tick extent
- confidence: sure

## Coincident endpoints render horizontal ticks on a horizontal guide
- where: packages/guides/src/guides/layer.ts:109 (createGuidesLayer)
- scenario: Draw a horizontal guide with span { min: 20, max: 20 }, as derived from the box of a vertical zero-width line. Both projected endpoints coincide. The shared tick helper sees equal x coordinates first and draws a horizontal tick. The marker should run vertically across the horizontal guide.
- evidence: read
- severity: low
- fix: packages/core/src/domains/snap/readoutDraw.ts
- size: function
- cause: segment orientation inferred from coincident points
- confidence: sure

## Replace accepts two ids and can undo against the wrong guide
- where: packages/guides/src/guides/ops.ts:55 (createReplaceGuideOp)
- scenario: Pass an existing guide A as from and guide B as to, which the signature accepts. Apply upserts B and leaves A in place. Inverting before apply creates an op that upserts A and leaves B in place. A move should have one stable id, or changing ids needs a defined replacement and inverse.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: independently supplied identities for one guide
- confidence: sure

## Getter-backed guides can hide a changed offset from equality
- where: packages/guides/src/guides/sameGuide.ts:6 (sameGuide)
- scenario: An importer wraps ruler records in a class with an own id and axis and a prototype offset getter backed by a private field. Add an instance at offset 20, then replace it with an instance of the same id at 30. Both satisfy Guide. Object.keys omits the offset, so addGuide silently keeps the old guide.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: own enumerable keys stand in for declared fields
- confidence: sure

## Duplicate initial ids survive updates and single-guide removal
- where: packages/guides/src/guides/useGuides.ts:36 (useGuides)
- scenario: Restore two ruler records with id "left" at offsets 20 and 40 through the typed initial array. Both render and snap. Calling addGuide for "left" replaces only the first record, and removeGuide("left") then leaves the second active. The store needs one guide per id for removal and replacement to identify one guide consistently.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: initialization bypasses id uniqueness
- confidence: sure

## A line-height gap ignores an intervening rectangle
- where: packages/guides/src/guides/alignment/spacing.ts:32 (hitsStrip)
- scenario: Measure x gaps with a horizontal line at x = 0..10, y = 5 and a box at x = 30..40, y = 0..10. A third box at x = 8..18, y = 0..10 crosses the measured segment at x = 10..18. It is excluded from the ahead list because its left edge lies before the line's right edge. The overlapping endpoints share the point y = 5, but hitsStrip can never detect the blocker for a zero-length cross span, so the result includes the obstructed 10..30 gap.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: flat cross spans use an inconsistent intersection rule
- confidence: sure

## A resize misses a valid equal gap after crossing the neighbor's near edge
- where: packages/guides/src/guides/alignment/spacing.ts:114 (spacingOffers)
- scenario: With all boxes sharing the same Y range, put targets at x = 0..10 and 35..45, and resize the moving box x = 20..60 from its max edge with x tolerance 35. Moving its max edge to 25 leaves 10 units on each side. The right target starts before the moving box's center (40), so the code never considers it for the resize and returns zero correction. A max-edge resize can use neighbors past the fixed min edge even when the dragged edge has passed them.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: translation's center cutoff reused for resize
- confidence: sure

## Matching leaks cached reference markers through its mutable result
- where: packages/guides/src/guides/alignment/spacing.ts:188 (equalGaps)
- scenario: Match against targets x = 0..10 and 30..40 in one row, with the moving box at 58..68 and tolerance 5. The returned 10..30 reference gap is a cached object. A caller offsets its min by 10 while preparing its own annotation, which the mutable SpacingGap type permits. Matching again with the same target coordinates reuses the changed 20..30 reference and loses the 2-unit snap.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: mutable cached gap objects escape
- confidence: sure

## Co-located gap labels discard cross spans needed for reference validation
- where: packages/guides/src/guides/alignment/spacing.ts:70 (measureGapSpans)
- scenario: At each end of an x gap, stack a box spanning y = 0..20 and a shorter one spanning y = 5..15. The resulting broad and narrow gap strips have identical endpoints on x and the same marker y = 10. With broad boxes ordered first, the broad strip is retained and a moving box at y = 1..4 suppresses the reference. With narrow boxes ordered first, the narrow strip survives and the reference remains available. The same scene should offer the same references regardless of target order.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: render-marker deduplication drops geometric coverage
- confidence: sure

## Parallax bounds resolve screen-pixel strokes at the wrong scale
- where: packages/guides/src/guides/alignment/sceneBounds.ts:53 (worldBoundsOf)
- scenario: Pass a camera scale of 2 and a plane map with scale 2 on both axes for a sibling with a 4 CSS px stroke. Its plane is drawn at 1 CSS px per plane unit. Resolving the stroke at the supplied camera scale first gives a 1-unit outset in the plane, and mapping back yields 0.5 camera-world units. The actual painted stroke reaches 1 camera-world unit, so the derived guides and spacing boxes miss the ink edges.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: plane conversion happens after camera-scale stroke measurement
- confidence: sure

## A rotated page supplies its stored edges while a rotated target supplies its visual edges
- where: packages/guides/src/guides/alignment/derive.ts:60 (deriveAlignmentGuides)
- scenario: Pass a Bounds page at x = 0, y = 0, width = 100, height = 40, rotation = π/2. Page guides advertise x = 0 and 100 and y = 0 and 40, while the same Bounds supplied as a target advertises x = 30 and 70 and y = -30 and 70. Page edges should track the rotated page or the option should require a precomputed axis-aligned box.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/alignment/types.ts
- size: design
- cause: page accepts pose fields that its emitter ignores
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

<!-- done: 11 findings, files read: 13 -->
