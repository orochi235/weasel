## The overview bypasses the document's minimum resize dimensions
- where: apps/guide-stoat/src/steps/30-kit/Stoat.tsx:241 (StoatEditor)
- scenario: Resize Start below 60 by 40 using its handles in the overview. The overview edits the same node without DRAG_OPTIONS, so a size the main canvas clamps can be committed there.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: resize options passed to only one canvas
- confidence: sure

## Page visibility toggles leave the sheet drawn
- where: apps/guide-stoat/src/steps/30-kit/Stoat.tsx:103 (StoatEditor)
- scenario: Turn off a page or the page run in the paint-order panel. Its content disappears but the white sheet remains in both canvases because the separate paper layer draws every placed page without consulting visibility.
- evidence: read
- severity: low
- fix:
- size: function
- cause: paper rendering ignores scene visibility
- confidence: sure

## The starting labels stay in their original text boxes when their boxes resize
- where: apps/guide-stoat/src/steps/30-kit/document.ts:44 (label)
- scenario: Widen Start from the right handle. Its body widens but its label keeps centering and wrapping within the original 120 by 80 child pose. Shrinking from the right can leave the text off center or outside the resized box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/30-kit/edits.ts
- size: design
- cause: fixed child text bounds
- confidence: sure

## Connection drags snap to hidden boxes
- where: apps/guide-stoat/src/steps/30-kit/centers.ts:16 (BOX_CENTERS.collect)
- scenario: Hide a box in the paint-order panel and drag a connector near its former center. The snap source still offers its center and draws a snap mark in empty space. Releasing there cannot pick the hidden box. Hiding a parent group has the same effect on its children.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: snap candidates are taken from unfiltered render order
- confidence: sure

## A modified click on the connection handle has no binding
- where: apps/guide-stoat/src/steps/30-kit/connect.ts:116 (connectContribution)
- scenario: Hold Shift to constrain a connection, press its handle, and release without moving far enough to start a drag. The handle claims the press but the unmodified click binding cannot absorb it, so the claimed click is dropped and warns in development.
- evidence: read
- severity: low
- fix:
- size: line
- cause: click and drag bindings accept different modifiers
- confidence: sure

## The paste status attributes all omissions to the first reason
- where: apps/guide-stoat/src/steps/30-kit/clipboard.ts:19 (omissionNote)
- scenario: Paste a copied selection containing a link whose endpoint was not copied and a child of a container that was omitted. The status counts both omissions but gives only the first reason as the explanation for the total.
- evidence: read
- severity: low
- fix:
- size: function
- cause: total count paired with one omission reason
- confidence: likely

## Files read

apps/guide-stoat/src/steps/30-kit/Stoat.tsx
apps/guide-stoat/src/steps/30-kit/StoatMenuBar.tsx
apps/guide-stoat/src/steps/30-kit/StylePanel.tsx
apps/guide-stoat/src/steps/30-kit/TreePanel.tsx
apps/guide-stoat/src/steps/30-kit/arrange.ts
apps/guide-stoat/src/steps/30-kit/centers.ts
apps/guide-stoat/src/steps/30-kit/clipboard.ts
apps/guide-stoat/src/steps/30-kit/commands.ts
apps/guide-stoat/src/steps/30-kit/connect.ts
apps/guide-stoat/src/steps/30-kit/document.ts
apps/guide-stoat/src/steps/30-kit/drawBox.ts

<!-- done: 6 findings, files read: 11 -->
