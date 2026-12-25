## Filled pane bodies clip ordinary overflowing content
- where: packages/labkit/src/chrome/regions/SidebarRegion.less:310 (filled pane body rule)
- scenario: Put a long list of ordinary paragraphs or form controls in a section with fill enabled. When the pane gets shorter than its content, the body clips the lower rows and offers no user scroll. SidebarSection.body accepts ordinary React content, and the pane promises a scrolling body.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fill disables body scrolling without establishing an inner scroller
- confidence: sure

## A seam move can discard sibling height changes
- where: packages/labkit/src/chrome/regions/SidebarPanes.tsx:208 (SidebarPanes)
- scenario: Drag a seam that makes the strip write two controlled pane sizes, such as growing the second pane into a third pane with a saved height. Both callbacks spread the same captured heights map. LabSections replaces its map with each callback's payload, so only the final write survives.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: synchronous whole-map updates use a stale snapshot
- confidence: sure

## A seam after a filling pane can refuse to move
- where: packages/labkit/src/chrome/regions/SidebarPanes.tsx:121 (Pane)
- scenario: With a filling first pane and an open second pane with a saved height, move the seam up. The strip can write just the smaller first height, leaving free space in its proposed layout. Labkit ignores the saved height when rendering the filler, so it retakes the same space and the seam stays put.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: released filler space is not assigned to an open neighbor
- confidence: sure

## Default resize handles cannot retain their moves
- where: packages/labkit/src/chrome/regions/SidebarPanes.tsx:208 (SidebarPanes)
- scenario: Render ordinary open sections and omit both optional height props. Drag a seam or press an arrow key on it. Windease reverts its write because Panel is placement-controlled, then Labkit drops the proposed height because the callback is absent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: placement control is registered without a height owner
- confidence: sure

## Overlay contributions ignore shared start and end ordering
- where: packages/labkit/src/chrome/regions/OverlayRegion.tsx:26 (OverlayRegion)
- scenario: Declare two overlays with the second marked start. It stays second in DOM order and can paint over the first at equal stacking levels. ContributionBase promises that start entries lead the region.
- evidence: read
- severity: low
- fix:
- size: line
- cause: region filtering skips layout ordering
- confidence: sure

## A disabled seam can take keyboard focus invisibly
- where: packages/labkit/src/chrome/regions/SidebarRegion.less:332 (seam focus rule)
- scenario: Tab through a stack whose pane minimums leave a seam with zero travel. Windease gives the aria-disabled separator a tab stop. The CSS removes its outline and excludes it from the replacement focus color, so there is no indication of the focused stop.
- evidence: read
- severity: low
- fix:
- size: line
- cause: outline suppression also matches disabled seams
- confidence: sure

## Files read
packages/labkit/src/chrome/regions/OverlayRegion.tsx
packages/labkit/src/chrome/regions/PaletteRegion.less
packages/labkit/src/chrome/regions/PaletteRegion.tsx
packages/labkit/src/chrome/regions/SidebarPanes.stories.tsx
packages/labkit/src/chrome/regions/SidebarPanes.tsx
packages/labkit/src/chrome/regions/SidebarRegion.less
packages/labkit/src/chrome/regions/SidebarRegion.stories.tsx
packages/labkit/src/chrome/regions/SidebarRegion.tsx

<!-- done: 6 findings, files read: 8 -->
