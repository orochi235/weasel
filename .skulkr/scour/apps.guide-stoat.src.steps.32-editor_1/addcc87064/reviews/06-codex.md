## Escape leaves a pointer session behind when the stencil palette unmounts
- where: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:112 (StencilPalette)
- scenario: Hold a stencil, press Escape, and switch away from the guide step with the pointer still down. The cancellation callback removes the carry from the tracked set and opens a replacement session without tracking its handle. Unmount leaves that session's document and window listeners registered. A later release can still arm click suppression after the palette is gone. Unmount should dispose of both kinds of session.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx
- size: function
- cause: untracked release session
- confidence: sure

## The stencil palette reverses physical arrow navigation in RTL
- where: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:67 (StencilPalette)
- scenario: In a right-to-left host, Note appears at the right end of the flex strip. With Note focused, ArrowLeft should move to Step on its left. The key handler passes no inline direction to rowKey, so it uses LTR navigation and treats ArrowLeft as a move toward the start of the list.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx
- size: line
- cause: missing inline direction
- confidence: sure

## A box insert paints explicit no-fill and no-stroke requests with preference colors
- where: apps/guide-stoat/src/steps/32-editor/BoxInsert.tsx:48 (BoxInsert)
- scenario: An InsertDep caller supplies `{ kind: 'box', style: { fill: null, stroke: null } }` to create a label without a painted box. The documented InsertStyle contract gives null the meaning “paint none” and gives omitted keys the dep's defaults. Both nulls instead fall through to Stoat's preference colors.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/BoxInsert.tsx
- size: line
- cause: nullish fallback conflates omitted and explicitly empty paint
- confidence: sure

## Releasing just outside a stencil still inserts it
- where: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:94 (StencilPalette)
- scenario: Mouse down a pixel inside Note's edge, move two pixels into the adjacent gap, and release without crossing the drag threshold. startCarry captures to the cell on press, so the browser targets the resulting click at Note. The release handler leaves that click alone and Note is inserted. Releasing off the cell should abandon a press that stayed below the carry threshold.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx
- size: function
- cause: pointer capture starts before the press becomes a carry
- confidence: sure

## Stencil release suppression can consume another pointer's click
- where: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:105 (StencilPalette)
- scenario: Start a touch carry and, before releasing it, hold the mouse button on another palette cell on a hybrid device. If the touch drag ends without a compatibility click, releasing the already-held mouse button within 500 ms can lose its legitimate click. The suppression is window-wide, ignores pointer identity, and the mouse press came before it was armed. Only the click belonging to the completed or canceled carry should be suppressed.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx
- size: function
- cause: unfiltered window click suppression
- confidence: likely

## The panel resize range can crop the overview canvas
- where: apps/guide-stoat/src/steps/32-editor/Stoat.css:72 (.stoat-side)
- scenario: Drag the panel seam to its supported 200 px minimum. Stoat mounts a 240 px-wide overview canvas inside this sidebar, which keeps the smaller fixed width and makes horizontal overflow scrollable through overflow-y. The overview can no longer show both edges at once, although its view is still fitted to a 240 px viewport. The overview should fit the supported sidebar widths or the minimum width should accommodate it.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/32-editor/prefs.ts
- size: line
- cause: sidebar minimum smaller than fixed overview
- confidence: sure

## Files read

apps/guide-stoat/src/steps/32-editor/BoxInsert.tsx
apps/guide-stoat/src/steps/32-editor/CommandDialogs.tsx
apps/guide-stoat/src/steps/32-editor/Panels.tsx
apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx
apps/guide-stoat/src/steps/32-editor/Stoat.css

<!-- done: 6 findings, files read: 5 -->
