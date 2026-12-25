## A seam update can discard another pane's height from the same drag
- where: packages/labkit/src/chrome/regions/SidebarPanes.tsx:208 (SidebarPanes)
- scenario: Resize a seam between two open panes with the story's setHeights callback. When both placement callbacks fire before React renders again, each builds a replacement record from the same heights snapshot. The later record discards the earlier pane's updated height, which is observable when the earlier pane stops filling.
- evidence: read
- severity: medium
- fix: packages/labkit/src/chrome/LabChrome.tsx, packages/labkit/src/chrome/regions/SidebarPanes.stories.tsx
- size: design
- cause: snapshot-based replacement from per-pane callbacks
- confidence: likely

## Resizing above a filling pane can open an unrelated folded section below it
- where: packages/labkit/src/chrome/regions/SidebarPanes.tsx:122 (Pane)
- scenario: Arrange open A, open filling B, and folded C. Move the seam between A and B down to grow A and shrink B. A height notification for B invokes openNext and opens C even though the adjustment was between A and B. C should stay folded until an adjustment grows its own pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unfolding inferred from a filler size change without identifying the seam
- confidence: likely

## Wrapped sidebar titles can extend past the measured header
- where: packages/labkit/src/chrome/regions/SidebarRegion.less:207 (.lk-sidebar-section__bar)
- scenario: Narrow the sidebar until a multiword title wraps to three lines, for example with trailing action and undock buttons occupying part of the row. The title button grows taller than the fixed bar and is centered in it. The measured folded pane remains one bar tall, so the title extends beyond its pane instead of fitting within the visible header.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed header height with unconstrained wrapping title
- confidence: sure

## Itemless palette contributions leave an empty toolbar
- where: packages/labkit/src/chrome/regions/PaletteRegion.tsx:43 (PaletteRegion)
- scenario: Pass a palette contribution with an id and region and neither optional payload field. It produces no ToolRail items, but still mounts the padded, bordered toolbar, which takes up layout space and exposes an empty Tools landmark. The palette should disappear when there are no items to render.
- evidence: read
- severity: low
- fix:
- size: line
- cause: emptiness check before filtering renderable items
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

<!-- done: 4 findings, files read: 8 -->
