## Reordering pages moves intervening followers out of their slots
- where: packages/core/src/core/pages/pageEdits.ts:52 (orderPages)
- scenario: With run children [A, connector, B], where the connector follows content on both pages, move B to page index 0. Moving B to child index 0 produces [B, A, connector]. The next iteration sees A already at page index 1 and stops, leaving the connector at child index 2 instead of retaining [B, connector, A].
- evidence: read
- severity: medium
- fix:
- size: function
- cause: page slots recomputed after each splice
- confidence: sure

## A locked descendant prevents the page edit from deleting its page
- where: packages/core/src/core/pages/pageEdits.ts:103 (setPages)
- scenario: Put artwork on page A and lock the artwork or its layer, then call removePage for A. The removal closure includes the artwork and removeMany checks its lock, so the page deletion throws. The documented page deletion removes everything on A and the nodes following it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cascading page removal uses ordinary node lock checks
- confidence: sure

## Placing an already visible root shifts its world position
- where: packages/core/src/core/pages/placeOnPages.ts:68 (destinations)
- scenario: Import a root whose bounds are x=99.75, y=10, width=10, height=10 onto a page covering x=0..100 with pasteboard off and no saved page id. The page already overlaps the root by 0.25 units. Placement still shifts the root left 0.75 units to satisfy keepOnPage, although the destination rule calls for shifting only when the root lies wholly off the page.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: minimum-overlap correction applied to intersecting roots
- confidence: sure

## A higher page layer can make ordinary content impossible to place
- where: packages/core/src/core/pages/placeOnPages.ts:160 (moveIn)
- scenario: Create a page run on an explicitly selected higher layer using createPageRun's layer option, then import a root on a lower layer whose bounds lie inside a page. Rebase succeeds and scene.move throws on the child-below-parent layer rule. The layer option and placement API together offer no destination or layer adjustment for this root.
- evidence: read
- severity: medium
- fix: packages/core/src/core/pages/pageNodes.ts
- size: design
- cause: page destinations ignore the scene layer ordering invariant
- confidence: sure

## A minted initial page run can collide with an explicitly named initial node
- where: packages/core/src/core/pages/pageNodes.ts:274 (initialPageSpecs)
- scenario: Construct a scene with page A, an initial mark named node-1, and a deterministic generateId callback that starts at node-1. The run takes node-1 before the initial marks are inserted, so construction hits a duplicate id. The generator should skip the explicit ids reserved by the same construction.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/scene.ts
- size: function
- cause: run id allocation does not see pending initial specs
- confidence: sure

## A grouped follower stays clipped to its group's page when its endpoints span pages
- where: packages/core/src/core/pages/placeOnPages.ts:55 (destinations)
- scenario: Import a root group on A containing a connector that depends on a mark in that group and another root mark on B. Only roots are classified as followers, so the group lands on A and the connector remains in it, clipped at A's edge. The follower rule puts a connector spanning pages under the run. The placement code already traverses the descendants to preserve their world poses, but never computes a follower destination for them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: follower classification visits only the roots being placed
- confidence: likely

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
