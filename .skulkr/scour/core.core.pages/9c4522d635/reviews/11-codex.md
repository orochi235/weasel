## Reordering pages moves non-page children out of their slots
- where: packages/core/src/core/pages/pageEdits.ts:52 (orderPages)
- scenario: With run children [A, connector, B], move B before A. Moving B to the first page slot produces [B, A, connector]. The next iteration sees A already in the second page slot and stops, leaving the connector at index 2 instead of preserving index 1 as specified.
- evidence: read
- severity: medium
- size: function
- cause: recomputed page slots after a shifting reorder
- confidence: sure

## Closing the pasteboard while changing the layout assigns content using the old page positions
- where: packages/core/src/core/pages/placeOnPages.ts:116 (placingOnPageRunWrite)
- scenario: Start with two 100×100 pages in a row with gap 40 and a pasteboard mark near (20, 160). Set the run to a column and disable its pasteboard in one setPageRun call. The mark is inside the future second page, but placement runs before the batch's layout pass. It sees the old row, chooses the first page, and shifts the mark onto it.
- evidence: read
- severity: medium
- size: design
- cause: placement reads child poses before layout settles
- confidence: sure

## Initial page runs can take an ordinary initial node's id
- where: packages/core/src/core/pages/pageNodes.ts:267 (initialPageSpecs)
- scenario: Initialize a scene with pages, an initial mark with id n1, and a sequential generateId starting at n1. The run checks the page ids and the empty scene but reserves none of the pending initial node ids. Construction adds the run as n1 and then fails when it adds the mark with that id.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/scene.ts
- size: function
- cause: pending initial node ids omitted from run id allocation
- confidence: sure

## Replacing pages can delete the document before rejecting the new page list
- where: packages/core/src/core/pages/pageNodes.ts:303 (replacePages)
- scenario: A caller uses replacePages on a populated scene without an enclosing batch and passes a page list with a duplicate id. Removal commits as its own edit before createPageRun validates the list and throws. The call leaves the document empty. Enclosing the replacement in its own batch would also let standalone successful calls undo the replacement in one step.
- evidence: read
- severity: medium
- size: function
- cause: deletion commits before validation and creation
- confidence: sure

## A rotated page is painted and picked as an upright rectangle
- where: packages/core/src/core/pages/pageNodes.ts:155 (placedPagesOf)
- scenario: Use the default rigid scene composition and set a 200×100 page node's rotation to 90 degrees through scene.setPose. The page frame and clip turn around the center, but placedPagesOf drops the rotation. The sheets layer still paints the 200×100 upright rectangle and pageForPoint can select the page in an exposed corner outside its clip.
- evidence: read
- severity: medium
- fix: packages/core/src/core/pages/pages.ts, packages/core/src/core/pages/pagesLayer.ts, packages/core/src/core/pages/pagePlacement.ts, packages/core/src/core/pages/fitViewToPage.ts
- size: design
- cause: placed page projection drops the composed frame
- confidence: sure

## Converting a scene to pages can fail when its lowest content layer is locked or hidden
- where: packages/core/src/core/pages/pageNodes.ts:234 (createPageRun)
- scenario: Put artwork on the bottom layer, lock that layer, and leave a higher layer unlocked and visible. Call setPages on the unpaged scene. The run and its pages are created on the higher layer through insertLayerOf, then placeOnPages tries to move the artwork under a page. Lifting the lock leaves the scene's layer-order check in force, so the conversion throws even though pages can be structurally added on the bottom layer.
- evidence: read
- severity: medium
- size: line
- cause: page creation uses the normal insert-layer policy for structural nodes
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

<!-- done: 6 findings, files read: 12 -->
