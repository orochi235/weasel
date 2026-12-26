## The sidebar border moves to the outside edge in RTL
- where: apps/guide-stoat/src/steps/30-kit/Panels.tsx:47 (Panels)
- scenario: Set `dir="rtl"` on the app's containing page. The flex row puts the sidebar to the left of the resize seam, and the resize handle follows RTL, but the hard-coded `side="right"` makes Sidebar.module.css draw its divider on the sidebar's left edge. The divider should face the seam on the right in this layout.
- evidence: read
- severity: low
- fix:
- size: line
- cause: physical sidebar side is hard-coded
- confidence: sure

## Canceling a stencil carry can leave document listeners after unmount
- where: apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx:116 (StencilPalette)
- scenario: Hold a stencil, press Escape, and switch away from the guide before releasing the pointer in another tab or window. The original carry removes itself from `live` and opens a second pointer session to suppress its release click. Unmount cancels only the carries in `live`. If the document misses the release, the second session keeps its document listeners and detached origin until matching input eventually reaches the document. Unmount should also close the session waiting for the release.
- evidence: read
- severity: low
- fix:
- size: function
- cause: release-suppression session is outside the palette's teardown tracking
- confidence: sure

## A long page title crowds out the box name in the Boxes list
- where: apps/guide-stoat/src/steps/30-kit/Stoat.css:224 (.stoat-list-page)
- scenario: Open a Stoat document with a page named "Quarterly planning and implementation review for the customer support team" and narrow the sidebar with the resize seam. SelectionList puts the full title in each corresponding row, and ItemList gives the row nowrap and overflow hidden. The page title refuses to shrink, so it can consume the entire row, hide the box name, and be clipped itself. Both names should retain readable space, with the long title truncated within its own allocation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded non-shrinking page label
- confidence: sure

## Captions disappear when a canvas view is mirrored
- where: apps/guide-stoat/src/steps/30-kit/PageCaption.tsx:12 (PageCaption)
- scenario: Render PageCaption with a canvas whose view flips the x axis, using the negative scale supported by the kit's viewport and covered by viewLaws.pbt.test.ts. For a page 600 units wide at scale -1, the starting point is the right edge and the caption writes a width of -600px. Stoat.css collapses the caption to zero width even when the paper is fully visible. The caption should use the screen-space top-left and positive dimensions of the paper.
- evidence: read
- severity: low
- fix:
- size: function
- cause: projected corners are assumed to remain in world order
- confidence: sure

## The stacked sidebar still overflows a narrow guide frame
- where: apps/guide-stoat/src/steps/30-kit/Stoat.css:99 (stacked sidebar sizing)
- scenario: Embed Stoat in a frame with 220 CSS pixels of usable width and leave Overview expanded. The body stacks the sidebar and sets its panels to 100%, but the Overview canvas still has a fixed CSS width of 240px from Stoat.tsx. It extends past its panel into the horizontal scroll area. The overview should fit the same available width as the stacked panel.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/30-kit/Stoat.tsx
- size: function
- cause: stacked sizing constrains panel wrappers only
- confidence: sure

## Deeply nested items lose their labels in the Boxes list
- where: apps/guide-stoat/src/steps/30-kit/Stoat.css:122 (Boxes list indentation)
- scenario: Repeatedly group an existing group with another box until the original box sits at depth 17, then shrink the sidebar to its 240px minimum. With the default tokens, the row has 246px of start padding before accounting for its end padding, while ItemList hides overflow. The row can be selected but its box name and page name disappear. Indentation should stop growing before it consumes the whole row.
- evidence: read
- severity: low
- fix:
- size: line
- cause: indentation grows without a width cap
- confidence: sure

## Files read

apps/guide-stoat/src/steps/30-kit/ActionButton.tsx
apps/guide-stoat/src/steps/30-kit/BoxInsert.tsx
apps/guide-stoat/src/steps/30-kit/CommandDialogs.tsx
apps/guide-stoat/src/steps/30-kit/PageCaption.tsx
apps/guide-stoat/src/steps/30-kit/Panels.tsx
apps/guide-stoat/src/steps/30-kit/Preferences.tsx
apps/guide-stoat/src/steps/30-kit/SelectionList.tsx
apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx
apps/guide-stoat/src/steps/30-kit/Stoat.css
apps/guide-stoat/src/steps/30-kit/Stoat.fixture.tsx
<!-- done: 6 findings, files read: 10 -->
