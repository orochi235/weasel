## Reordering pages shifts the slots of cross-page followers
- where: packages/core/src/core/pages/pageEdits.ts:52 (orderPages)
- scenario: A run has children [page A, cross-page connector, page B]. Moving B before A produces [B, A, connector]. The connector should retain its middle slot, giving [B, connector, A].
- evidence: read
- severity: medium
- fix:
- size: function
- cause: insertion-style reorder shifts intervening non-page children
- confidence: sure

## Explicit file page assignments are ignored for followers
- where: packages/core/src/core/pages/placeOnPages.ts:55 (destinations)
- scenario: A file supplies an existing page A as a connector's saved page through options.pageOf, while the connector follows two nodes landing on B. Placement puts the connector on B without reading its saved page. The option promises to put a named root on A at its existing world position.
- evidence: read
- severity: low
- fix:
- size: function
- cause: follower classification precedes the explicit page override
- confidence: sure

## Converting a scene to pages can fail on content in a lower locked layer
- where: packages/core/src/core/pages/pageNodes.ts:234 (createPageRun)
- scenario: A scene has artwork on a bottom layer that the user locks, and an unlocked layer above it. setPages creates its structure on the upper layer via insertLayerOf. placeOnPages bypasses locks, but scene.move still rejects placing the bottom-layer artwork below its new parent's layer. The conversion fails despite placement explicitly supporting locked-layer artwork.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/insertLayer.ts
- size: function
- cause: default page layer chosen by insertion eligibility instead of layer ordering
- confidence: sure

## Initial page-run IDs can collide with initial artwork
- where: packages/core/src/core/pages/pageNodes.ts:274 (initialPageSpecs)
- scenario: Use the sequential generateId pattern from scene.nodes.test.ts and supply initial artwork whose explicit ID is the first generated ID, plus pages with distinct IDs. The page run takes the artwork ID because the scene is still empty. createScene then rejects the initial artwork as a duplicate.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/scene.ts
- size: function
- cause: initial run ID generation does not reserve explicit initial node IDs
- confidence: sure

## Closing the pasteboard while changing layout places artwork using the old layout
- where: packages/core/src/core/pages/placeOnPages.ts:123 (placingOnPageRunWrite)
- scenario: Two pages are side by side with the pasteboard enabled. Artwork just below A is off both pages, at a world position that will be inside B in a column layout. Set direction to column and pasteboard to false in one setPageRun call. Placement uses the still-horizontal page poses, assigns artwork to A and shifts it, then the layout pass puts B below A. The artwork should land on B at its existing position.
- evidence: read
- severity: medium
- fix: packages/core/src/core/pages/pageRunLayout.ts
- size: function
- cause: placement reads page poses before the layout pass applies the new settings
- confidence: sure

## Placing artwork that already overlaps a page can move it
- where: packages/core/src/core/pages/placeOnPages.ts:68 (destinations)
- scenario: With pasteboard off, an imported rectangle overlaps its assigned page by half a world unit. placeOnPages moves it another half unit into the page even though the placement rule says to shift only artwork wholly off its page. The same import preserves its position when the file explicitly records that page.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: minimum-overlap shift applied to artwork that already overlaps
- confidence: sure

## Closing the pasteboard leaves existing followers in the run after their targets join a page
- where: packages/core/src/core/pages/placeOnPages.ts:123 (placingOnPageRunWrite)
- scenario: On a one-page scene with the pasteboard on, add two marks in the gap and a connector depending on both through addOnPages. The marks stay at the root and the connector goes into the run. Turn the pasteboard off. Both marks go onto the sole page, but the connector stays in the run because placement only considers root followers. It should join the page and inherit its clipping and movement.
- evidence: read
- severity: medium
- fix: packages/core/src/core/pages/pagePlacement.ts
- size: function
- cause: placement computes follower destinations only for roots being placed
- confidence: sure

## Files read

packages/core/src/core/pages/fitViewToPage.ts
packages/core/src/core/pages/legacyPages.ts
packages/core/src/core/pages/pageClip.ts
packages/core/src/core/pages/pageEdits.ts
packages/core/src/core/pages/pageNodes.ts
packages/core/src/core/pages/pagePlacement.ts
packages/core/src/core/pages/pageRunLayout.ts
packages/core/src/core/pages/pagedFixture.ts
packages/core/src/core/pages/pages.ts
packages/core/src/core/pages/pagesLayer.ts
packages/core/src/core/pages/placeOnPages.ts
packages/core/src/core/pages/usePlacedPages.ts
<!-- done: 7 findings, files read: 12 -->
