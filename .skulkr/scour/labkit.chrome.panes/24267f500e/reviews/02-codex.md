## Sidebar seams discard height changes when the optional callback is omitted

- where: packages/labkit/src/chrome/regions/SidebarPanes.tsx:112 (Pane)
- scenario: Mount two open sections with just contributions, ctx and a viewport. Drag their enabled seam. The panel registers a placement controller, so windease reverts its proposed height and hands it to the controller. The controller reaches the optional callback at line 208 and drops the proposal. The seam should resize the stack under the documented default props.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional placement control with no local height state
- confidence: sure

## One seam movement can overwrite another height from the same movement

- where: packages/labkit/src/chrome/regions/SidebarPanes.tsx:208 (SidebarPanes)
- scenario: Put an explicit filler first and give the second and third sections saved heights. Drag the seam between the second and third down. Increasing the second pane alone would shrink the filler above it and leave the seam stationary, so the strip also writes a smaller third pane. Windease calls both placement controllers synchronously in one transaction. Both callbacks spread the same rendered heights object, so the later full-map write replaces the earlier update. Both sizes should survive the movement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: full-map replacements derived from the same captured state
- confidence: sure

## Filling sidebar panes clip bodies that rely on the section to scroll

- where: packages/labkit/src/chrome/regions/SidebarRegion.less:310 (.lk-sidebar-section[data-fill] > .lk-sidebar-section__body)
- scenario: Give a tall section of ordinary content, such as the paragraphs in SectionsScrollApart, the documented fill option. The fill attribute changes its body from overflow-y auto to overflow hidden. Wheel or touch scrolling can no longer reach the bottom of the list, even though SidebarSection.fill promises a bounded scrolling body.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fill styling assumes the contribution supplies a nested scroller
- confidence: sure

## The seam after an explicit filler can discard its entire movement

- where: packages/labkit/src/chrome/regions/SidebarPanes.tsx:83 (Pane)
- scenario: In a 600px stack, make the first of three sections fill and save heights of 150px and 120px for the other two. Drag the seam after the first section upward. The strip can shorten the first pane by writing just its height, leaving free space below. SidebarPanes saves that height but omits it from the filler's placement, so the filler takes the same spare space again and the seam snaps back. An enabled seam should move by resizing the adjoining pane as the filler gives up space.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resize proposals for the filler are persisted but excluded from layout
- confidence: sure

## Overlay rendering ignores contribution ordering flags

- where: packages/labkit/src/chrome/regions/OverlayRegion.tsx:26 (OverlayRegion)
- scenario: Declare a custom overlay with end: true before a second overlay, and have both render overlapping siblings with the same stacking level. The first is still emitted first, so the second paints over it. The shared contribution contract puts the marked contribution at the end, which would paint it last in this setup. Palette and sidebar apply the shared layout order.
- evidence: read
- severity: low
- fix:
- size: line
- cause: render uses declaration order without applying layout order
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

<!-- done: 5 findings, files read: 8 -->
