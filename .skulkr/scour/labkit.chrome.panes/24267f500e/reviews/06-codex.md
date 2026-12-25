## Custom palette tools display stale shortcut labels after remapping
- where: packages/labkit/src/chrome/regions/PaletteRegion.tsx:35 (PaletteRegion)
- scenario: Declare a palette tool with a shortcut, then remap that tool so the live tool slot reports a different shortcut for its ID. The tooltip still shows the declared shortcut. The slot contract says the live shortcut replaces the declared one. Built-in tool contributions already resolve this upstream, while caller-supplied items go through unchanged.
- evidence: read
- severity: medium
- fix: packages/labkit/src/chrome/builtins.tsx
- size: function
- cause: palette rendering ignores the live tool shortcut map
- confidence: sure

## A filling pane's seam can advertise movement that the stack discards
- where: packages/labkit/src/chrome/regions/SidebarPanes.tsx:84 (Pane)
- scenario: Put an open section with fill: true above an open section with a saved height of 150 px, in a 400 px stack. Move the first seam upward by 8 px. The strip can lay out the proposed smaller first pane while keeping the second at 150 px, so it only proposes a change to the first. The callback records the proposed height, but Pane always omits the first pane's height while it fills. The seam stays put instead of transferring those pixels to the second pane.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: filler placement discards the resize without transferring its height
- confidence: sure

## One resize can overwrite another height from the same strip dispatch
- where: packages/labkit/src/chrome/regions/SidebarPanes.tsx:208 (SidebarPanes)
- scenario: In a 300 px stack, start with the first two open sections saved at 102 px each and a third filling the remaining 96 px. Grow the first by 6 px. The strip can write sizes for both the first and second panes because the filler is at its floor. The placement callbacks run in the same dispatch, each spreading the original heights map. With a state setter as in the story, the later replacement restores the earlier pane's stale height. The resulting map should retain all height changes from the dispatch.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: multi-pane resize writes independent replacements from one snapshot
- confidence: likely

## Filling sections clip ordinary overflowing bodies
- where: packages/labkit/src/chrome/regions/SidebarRegion.less:310 (.lk-sidebar-panes)
- scenario: Use the story's long list of paragraphs as the body of a section with fill: true. The outer pane bounds the body, and the fill-specific overflow rule removes its scrollbar and wheel scrolling. Paragraphs below the viewport are unreachable because the body has no inner scroller. Each pane's body should remain scrollable when it overflows.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fill forces hidden overflow for all body content
- confidence: sure

## Disabled seams disappear from the keyboard focus indication
- where: packages/labkit/src/chrome/regions/SidebarRegion.less:332 (.lk-sidebar-panes)
- scenario: Shrink the sidebar until the panes sit at their minimum heights and Tab to a seam. Windease can still give its aria-disabled separator a tab stop. The lab removes its focus outline and excludes disabled seams from the replacement focus style. The focused stop should remain visible or be removed from tab order.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconditional outline removal with a conditional replacement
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
