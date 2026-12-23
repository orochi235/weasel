## Reusing a guide op in one batch loses the first application’s undo state
- where: packages/guides/src/guides/ops.ts:28 (addGuideOp)
- scenario: Start with guide g at x=10. Construct an add op that sets g to x=20, then apply a history batch containing that op, a remove-g op, and the same add op again. The second add overwrites its saved predecessor with undefined. Undo constructs two remove inverses for the add, and ends with g missing instead of restored at x=10.
- evidence: read
- severity: medium
- fix: packages/guides/src/guides/ops.ts
- size: design
- cause: one undo snapshot per op instance instead of per recorded application
- confidence: sure

## A failed gap subscription leaves the guide listener registered
- where: packages/guides/src/guides/layer.ts:63 (subscriptionOf)
- scenario: Mount a layer whose guide subscription succeeds and whose gap subscription throws because its external gap store has already closed. The layer never returns an unsubscribe for the first listener, so guide updates keep calling the failed layer’s repaint callback.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/layer.ts
- size: function
- cause: combined registration has no rollback
- confidence: sure

## A guide just outside the viewport loses ticks that reach into it
- where: packages/guides/src/guides/layer.ts:99 (createGuidesLayer)
- scenario: Pan a vertical spanned guide to screen x=-2 with both endpoints vertically on screen. With the default six-pixel ticks and one-pixel stroke, the ticks reach x=1, but the guide is skipped because its centerline is more than one pixel outside the viewport. The horizontal branch has the same problem.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/layer.ts
- size: line
- cause: culling ignores perpendicular tick extent
- confidence: sure

## Changing one returned spacing marker corrupts later matches
- where: packages/guides/src/guides/alignment/spacing.ts:225 (referenceGaps)
- scenario: Match a box at x=59 with width 10 against boxes at x=0 and x=30 with width 10, all with the same y range. With x tolerance 2, the box snaps to x=60 and the returned gaps include [10,30]. A client that adjusts the returned reference marker’s max to 31 for display also changes the cached reference size. The next identical match snaps to x=61 instead of x=60.
- evidence: read
- severity: medium
- fix: packages/guides/src/guides/alignment/spacing.ts
- size: line
- cause: writable public gap aliases cached measurement
- confidence: sure

## Matching a resize can ignore the neighbor on the moving side
- where: packages/guides/src/guides/alignment/spacing.ts:109 (spacingOffers)
- scenario: Resize the right edge of a box spanning x=[20,40]. Put its left neighbor at [0,15] and right neighbor at [28,29], with all three sharing the same y range. With x tolerance 17, the valid equal-gap resize puts the right edge at 23, leaving 5 on each side. The right neighbor starts before the old center at 30, so it is excluded and no resize is offered.
- evidence: read
- severity: medium
- fix: packages/guides/src/guides/alignment/spacing.ts
- size: function
- cause: resize neighbor search uses the old center instead of the fixed edge
- confidence: sure

## The same measured gap can be eligible or ineligible when targets are reordered
- where: packages/guides/src/guides/alignment/spacing.ts:70 (measureGapSpans)
- scenario: At each of x=[0,10] and x=[30,40], stack a box spanning y=[0,20] with one spanning y=[5,15]. The gap [10,30] at y=10 gets both shared spans, but deduplication keeps only the first. For a moving box at x=[15,20], y=[1,3], referenceGaps accepts that marker if the narrow pair comes first and rejects it if the wide pair comes first.
- evidence: read
- severity: medium
- fix: packages/guides/src/guides/alignment/spacing.ts
- size: function
- cause: deduplication discards occupancy spans before matching
- confidence: sure

## Guide layer subscriptions lose their options object as the method receiver
- where: packages/guides/src/guides/layer.ts:57 (subscriptionOf)
- scenario: Pass a class instance implementing GuidesLayerOptions with subscribe(listener) delegating to this.guideStore.subscribe(listener), and subscribeGaps delegating to this.gapStore. The combined subscription calls both methods as bare functions, so reading this.guideStore throws when the layer mounts. With a single source the method instead becomes a method of the returned layer and still lacks its original receiver.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/layer.ts
- size: function
- cause: copying methods without binding them to the options object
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
