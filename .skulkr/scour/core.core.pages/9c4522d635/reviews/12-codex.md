## Moving a page shifts the sibling slots of cross-page followers
- where: packages/core/src/core/pages/pageEdits.ts:52 (orderPages)
- scenario: The run's children are page A, a connector spanning pages, then page B. Move B to page index 0 → reordering B to A's slot produces B, A, connector. The second iteration sees A in the second page position and stops, leaving the connector outside its original sibling slot.
- evidence: read
- severity: medium
- size: function
- cause: page slots are recalculated after each splice
- confidence: sure

## Returning a document to pages can fail when a root is on a lower layer
- where: packages/core/src/core/pages/placeOnPages.ts:157 (moveIn)
- scenario: Create a run on the ink layer with pasteboard enabled and keep a root on the lower paper layer. Turn off the pasteboard via setPageRun → placement picks a page or the run, then scene.move rejects the subtree because its layer is below the destination's. The edit fails instead of placing the content.
- evidence: read
- severity: medium
- size: design
- cause: destination selection ignores the scene's parent layer constraint
- confidence: sure

## Adding the first page leaves existing connectors outside that page
- where: packages/core/src/core/pages/pageEdits.ts:116 (setPages)
- scenario: Call setPages with an empty list in a scene containing two marks and a root connector that follows both. The marks stay at the top because there are no pages, while placeOnPages puts the connector under the run. Then call addPage with a page containing both marks → the marks move onto it, but adoption only visits roots, leaving the connector unclipped under the run even though both dependencies now share a page.
- evidence: read
- severity: medium
- size: function
- cause: adoption after an empty run omits followers already inside the run
- confidence: sure

## The generated initial run ID can collide with initial content
- where: packages/core/src/core/pages/pageNodes.ts:275 (initialPageSpecs)
- scenario: Construct a paged scene with the sequential generateId pattern used by pageEdits.shrunk.test.ts, an initial mark with persisted ID page-1, and a page with ID cover. The generator first yields page-1 → initialPageSpecs reserves it for the run, and createScene appends the mark's spec afterward. Tree construction throws on the duplicate ID instead of reserving the mark's explicit ID before minting the run.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/scene.ts
- size: function
- cause: run ID minting sees page IDs but cannot see pending initial node IDs
- confidence: sure

## Closing the pasteboard can strand a connector in the old container
- where: packages/core/src/core/pages/placeOnPages.ts:123 (placingOnPageRunWrite)
- scenario: With the pasteboard on, put one mark on a page and another mark just off that page. A connector following both belongs under the run. Turn the pasteboard off → the root mark moves onto the same page as the first, but the connector is excluded from the roots sent to placeOnPages and stays under the run, where the page cannot clip it.
- evidence: read
- severity: medium
- size: function
- cause: closing the pasteboard does not rehome existing followers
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

<!-- done: 5 findings, files read: 12 -->
