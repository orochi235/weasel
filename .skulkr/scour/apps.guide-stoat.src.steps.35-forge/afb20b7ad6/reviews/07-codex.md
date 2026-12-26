## Canceling a stencil carry can leave a pointer session behind after unmount
- where: apps/guide-stoat/src/steps/35-forge/StencilPalette.tsx:112 (StencilPalette)
- scenario: Start a carry, switch windows with the mouse held, and release outside the browser. The blur handler opens a replacement session after removing the carry from the tracked set. If the palette unmounts before the page sees further input from that pointer, its cleanup leaves the replacement session and its document listeners live.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation-only pointer session is outside the cleanup set
- confidence: sure

## Zoom Out can enlarge the page after Fit Page
- where: apps/guide-stoat/src/steps/35-forge/commands.ts:59 (useCommands)
- scenario: Fit the stock 600-unit page in a 180-pixel workspace. The page fit allows a scale below 25%. Press Zoom Out and zoomAt clamps the new scale up to 25%, enlarging the page even though the command asks to shrink it.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/35-forge/Stoat.tsx
- size: function
- cause: page fitting and zoom commands use different minimum scales
- confidence: sure

## A straight box-tool drag commits a box with no area
- where: apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx:47 (BoxInsert)
- scenario: Turn Snap off and drag the box tool horizontally far enough to start the gesture while keeping the same Y, for example with automated pointer input or a mouse constrained to the same row. The insert preview has zero height. BoxInsert still creates the box and label and records Draw box. A drag with no drawable box should leave the document and prior selection intact, as the covered insert dep does for a zero-area rectangle.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing drawable-extent check in custom commit
- confidence: sure

## Box replay reselects the insertion parent
- where: apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx:52 (BoxInsert)
- scenario: Draw a box while editing inside a group, then replay the draw through the last-operation control after leaving that group. The insert action supplies the original group in ends.parent, but BoxInsert asks the live insertInto dep again and can land the replacement on the page. A replay should keep its original parent or decline if that parent can no longer accept it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replay parent and refused site are ignored
- confidence: likely

## Box inserts can write to a hidden layer
- where: apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx:42 (BoxInsert)
- scenario: Hide the boxes layer through Paint order, then click a stencil or draw with the box tool. The guard checks only the layer's lock flag and the custom commit writes to boxes regardless of visibility. This adds invisible content and an undo entry where the layer should refuse the insert.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: forced destination bypasses the normal shown-layer check
- confidence: sure

## Connect still snaps to other boxes when that preference is off
- where: apps/guide-stoat/src/steps/35-forge/connect.ts:81 (connectAction)
- scenario: Leave Snap on, turn off Snap to other boxes in View, and drag a connector near Work's center at a zoom where the pointer can be within snap reach just outside Work. The connector can snap onto Work and create a link. The preference removes the alignment preset, but the connect action unconditionally supplies the separate box-center source.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/35-forge/Stoat.tsx, apps/guide-stoat/src/steps/35-forge/preset.ts
- size: function
- cause: box-center snap source is independent of the preference
- confidence: sure

## New and Open can carry an entered group into the replacement document
- where: apps/guide-stoat/src/steps/35-forge/Stoat.tsx:218 (StoatEditor)
- scenario: Enter the starter group and choose File → New. The new document has another group with the same ID. The entered-group store is shared by the canvases and keyed by the scene instance, which the command reuses. The store still resolves the old ID, so selection remains scoped to the new group and a stencil activated from the palette can be inserted into it. The replacement document should start at the top level.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: document replacement leaves the entered-group chain intact
- confidence: sure

## A short side-by-side workspace lets canvas controls overflow into the bottom dock
- where: apps/guide-stoat/src/steps/35-forge/Stoat.css:127 (.stoat-main)
- scenario: Mount Stoat in a wide, 400-pixel-tall frame and move a toolbar into the bottom dock. The top and bottom docks consume height, then the tools, stencils, fixed 320-pixel stage and page strip exceed what remains. The dispatch log can shrink to zero, but the main column has no scrolling overflow in this layout, so canvas content and controls extend into the bottom dock or beyond the frame. The main column needs a way to reach those controls within the workspace.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fixed-height content exceeds the workspace without a scroll container
- confidence: sure

## Files read

apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx
apps/guide-stoat/src/steps/35-forge/Inspector.css
apps/guide-stoat/src/steps/35-forge/Inspector.stories.css
apps/guide-stoat/src/steps/35-forge/Inspector.stories.tsx
apps/guide-stoat/src/steps/35-forge/Inspector.tsx
apps/guide-stoat/src/steps/35-forge/Panels.tsx
apps/guide-stoat/src/steps/35-forge/StencilPalette.tsx
apps/guide-stoat/src/steps/35-forge/Stoat.css
apps/guide-stoat/src/steps/35-forge/Stoat.tsx
apps/guide-stoat/src/steps/35-forge/StylePanel.tsx
apps/guide-stoat/src/steps/35-forge/commands.ts
apps/guide-stoat/src/steps/35-forge/connect.ts
apps/guide-stoat/src/steps/35-forge/document.ts
apps/guide-stoat/src/steps/35-forge/icons.ts
apps/guide-stoat/src/steps/35-forge/link.ts
apps/guide-stoat/src/steps/35-forge/menus.ts
apps/guide-stoat/src/steps/35-forge/prefs.ts
apps/guide-stoat/src/steps/35-forge/preset.ts
apps/guide-stoat/src/steps/35-forge/rulers.ts
apps/guide-stoat/src/steps/35-forge/sideFit.ts
apps/guide-stoat/src/steps/35-forge/toolbars.tsx
<!-- done: 8 findings, files read: 21 -->
