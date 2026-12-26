## Stencil cancellation leaves a release watcher behind when the palette unmounts
- where: apps/guide-stoat/src/steps/46-chart/StencilPalette.tsx:117 (StencilPalette)
- scenario: Press a stencil, hit Escape while still holding it, and navigate away from the step before releasing. Escape removes the carry from the tracked set and opens a second pointer session. Unmount cancels only the tracked carries, so the second session keeps its document and window listeners and can still arm a window click suppressor on release. Unmount should dispose of both sessions.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: Escape release session has no tracked owner
- confidence: sure

## Replaying Draw box can change the box's parent
- where: apps/guide-stoat/src/steps/46-chart/BoxInsert.tsx:40 (BoxInsert)
- scenario: Enter the opening group, draw a box inside it, then leave the group before changing the Label in the last-operation panel. The insert action replays with the original group's id in ends.parent, but BoxInsert chooses a new site using the current entered group. The replacement lands directly on the page instead of staying inside the original group.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pinned insert parent ignored
- confidence: sure

## A straight Box drag creates a node with no area
- where: apps/guide-stoat/src/steps/46-chart/BoxInsert.tsx:36 (BoxInsert)
- scenario: Drag the Box tool horizontally while holding the same y coordinate, for example with a mouse or with both ends snapped to the same grid line. The dep inserts a zero-height box and label and adds a Draw box history entry. The kit's normal insert commit declines rectangular drags with no area.
- evidence: read
- severity: low
- fix:
- size: line
- cause: insert skips the drawn-extent check
- confidence: sure

## Menu and keyboard paste put successive copies at the same offset
- where: apps/guide-stoat/src/steps/46-chart/clipboard.ts:40 (useStoatClipboard)
- scenario: Copy a box, choose Paste from the menu, then press Cmd+V on the same canvas with the same system clipboard content. With ordinary cascade placement both paths use the first offset, so the second copy covers the first. The menu uses the in-memory run and Stoat.tsx sends the keyboard paste through the canvas ingestion handler, which tracks a separate run. Successive pastes of the same copy should continue the cascade.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/Stoat.tsx
- size: design
- cause: separate cascade state for the two paste entry points
- confidence: sure

## The sidebar's minimum width clips the overview when a vertical scrollbar appears
- where: apps/guide-stoat/src/steps/46-chart/Stoat.css:72 (.stoat-side)
- scenario: Drag the sidebar down to its 240px minimum with enough history or tree rows to scroll, in a browser using space-consuming scrollbars. The scrollbar takes space from the declared width and the fixed 240px overview no longer fits without horizontal scrolling. The preference defines 240px as the width available inside the scrollbar.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/46-chart/Panels.tsx
- size: function
- cause: fixed width does not account for the scrollbar gutter
- confidence: sure

## Overview edits can place boxes beyond the main canvas's pan bounds
- where: apps/guide-stoat/src/steps/46-chart/Stoat.tsx:317 (StoatEditor)
- scenario: Use the hand tool to pan the overview far beyond the pages, then draw a box there. The overview has no view bounds and the document permits pasteboard nodes. The main canvas clamps to the page run plus 200 world units, so it cannot pan to the new box even though both canvases edit the same document.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: editable overview can reach outside the main canvas's page-only bounds
- confidence: sure

## The frame readout displays the previous canvas's count after detachment
- where: apps/guide-stoat/src/steps/46-chart/FrameReadout.tsx:22 (FrameReadout)
- scenario: Render the readout with a canvas, receive a frame, and later pass null while a replacement canvas mounts. The component keeps displaying the previous painted count alongside the current total. The null-canvas state should show Waiting for a frame until the replacement has painted.
- evidence: read
- severity: low
- fix:
- size: function
- cause: count state outlives the canvas that supplied it
- confidence: sure

## Files read
apps/guide-stoat/src/steps/46-chart/BoxColorSlider.tsx
apps/guide-stoat/src/steps/46-chart/BoxInsert.tsx
apps/guide-stoat/src/steps/46-chart/FrameReadout.tsx
apps/guide-stoat/src/steps/46-chart/Inspector.tsx
apps/guide-stoat/src/steps/46-chart/Panels.tsx
apps/guide-stoat/src/steps/46-chart/SelectionList.tsx
apps/guide-stoat/src/steps/46-chart/StencilPalette.tsx
apps/guide-stoat/src/steps/46-chart/Stoat.css
apps/guide-stoat/src/steps/46-chart/Stoat.tsx
apps/guide-stoat/src/steps/46-chart/StylePanel.tsx
apps/guide-stoat/src/steps/46-chart/chart.ts
apps/guide-stoat/src/steps/46-chart/clipboard.ts
apps/guide-stoat/src/steps/46-chart/commands.ts
<!-- done: 7 findings, files read: 13 -->
