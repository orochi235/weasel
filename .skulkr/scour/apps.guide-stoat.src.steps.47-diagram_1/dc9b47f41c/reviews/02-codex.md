## Replaying a box insertion can put it in a different container
- where: apps/guide-stoat/src/steps/47-diagram/BoxInsert.tsx:40 (BoxInsert commit)
- scenario: Draw a box inside an entered group, leave that group, then adjust the insert through Last Operation. The insert action supplies the original parent in ends.parent on replay, but BoxInsert chooses the parent from the current entered group and drag point. The replacement can land directly on the page or in a different group. Replay should preserve the recorded parent or decline if it no longer admits the insert.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: recorded insertion parent ignored
- confidence: sure

## Arrow keys move stencil focus in the wrong direction in RTL
- where: apps/guide-stoat/src/steps/47-diagram/StencilPalette.tsx:70 (onKeyDown)
- scenario: In a right-to-left host, the first stencil appears on the right of the second. Focus the first and press Left. The palette passes no direction to rowKey, so Left tries to go to an earlier index instead of focusing the next stencil visually to the left.
- evidence: read
- severity: low
- fix:
- size: line
- cause: horizontal navigation defaults to LTR
- confidence: sure

## The release listener installed after Escape outlives the stencil palette
- where: apps/guide-stoat/src/steps/47-diagram/StencilPalette.tsx:115 (press onCancel)
- scenario: Start a stencil drag, press Escape while holding the pointer, then unmount the palette. The carry has already been removed from live and the replacement pointer session has no tracked handle. Its document and window listeners survive unmount and can still arm global click suppression on release.
- evidence: read
- severity: low
- fix:
- size: function
- cause: replacement pointer session has no unmount cleanup
- confidence: sure

## Auto layout checks a rotated lane as though it were unrotated
- where: apps/guide-stoat/src/steps/47-diagram/autoLayout.ts:68 (autoLayout)
- scenario: Rotate the opening 560 by 120 lane by a quarter turn. Its painted footprint now runs vertically through the middle of the page and crosses the rows above its nominal top at y=170. A rightward rank placement in that upper area can overlap the vertical strip, but rectsOverlap receives the lane pose's x, y, width and height and ignores its rotation. Conversely, a placement entering the old horizontal strip can be wrongly refused.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: world pose used as axis-aligned bounds
- confidence: sure

## A narrow stacked sidebar requires horizontal scrolling to see the whole overview
- where: apps/guide-stoat/src/steps/47-diagram/Stoat.tsx:328 (StoatEditor)
- scenario: Open the editor in a 240 CSS pixel frame. App padding and sidebar chrome leave less than 240 pixels for the stacked Overview panel. Its canvas stays 240 pixels wide and useOverviewFit fits to that fixed size, so part of the fitted overview lies outside the visible sidebar and must be scrolled into view. The overview should fit the panel's available width.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/overview.ts
- size: function
- cause: overview dimensions fixed independently of the stacked panel
- confidence: sure

## A long box name pushes the page name out of its list row
- where: apps/guide-stoat/src/steps/47-diagram/Stoat.css:195 (.stoat-list-row)
- scenario: Rename a box to a multiword title wider than the sidebar, then open Boxes. ItemList makes the row nowrap, and the first flex child keeps its automatic minimum width. The page name is pushed past the clipping boundary, so the row no longer shows which page the box is on. The page name needs reserved space while the box name truncates.
- evidence: read
- severity: low
- fix:
- size: line
- cause: flex label keeps its min-content width
- confidence: sure

## The docked workspace overflows the bottom toolbars in short, wide frames
- where: apps/guide-stoat/src/steps/47-diagram/Stoat.css:68 (.stoat-body)
- scenario: Open Stoat in a wide 400-pixel-tall frame, such as a wide browser window with developer tools docked below. The dock's middle track has only the space left by the toolbars, while the main column has a nonshrinking 320-pixel stage plus the palette and page strip. The side-by-side body has no scroll container for that column, so its controls spill into the bottom dock instead of remaining reachable by scrolling the workspace.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: short side-by-side workspace lacks overflow handling
- confidence: likely

## Files read

apps/guide-stoat/src/steps/47-diagram/BoxColorSlider.tsx
apps/guide-stoat/src/steps/47-diagram/BoxInsert.tsx
apps/guide-stoat/src/steps/47-diagram/Inspector.tsx
apps/guide-stoat/src/steps/47-diagram/Panels.tsx
apps/guide-stoat/src/steps/47-diagram/SelectionList.tsx
apps/guide-stoat/src/steps/47-diagram/StencilPalette.tsx
apps/guide-stoat/src/steps/47-diagram/Stoat.css
apps/guide-stoat/src/steps/47-diagram/Stoat.tsx
apps/guide-stoat/src/steps/47-diagram/StylePanel.tsx
apps/guide-stoat/src/steps/47-diagram/autoLayout.ts
apps/guide-stoat/src/steps/47-diagram/chart.ts
apps/guide-stoat/src/steps/47-diagram/clipboard.ts

<!-- done: 7 findings, files read: 12 -->
