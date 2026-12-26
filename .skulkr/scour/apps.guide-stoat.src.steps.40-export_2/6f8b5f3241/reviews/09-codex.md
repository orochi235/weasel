## Connect can snap to a box whose center is covered by another box

- where: apps/guide-stoat/src/steps/40-export/connect.ts:76 (connectAction)
- scenario: Overlap Work and Done so Work's center is covered by Done, then drag from Start close to Work's center. The unfiltered center source can pull to Work's center, but the release picks Done there. Only centers whose box wins the release pick should attract the line.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/connect.ts
- size: line
- cause: center source omits the release pick
- confidence: sure

## Connect can link a box underneath its own source

- where: apps/guide-stoat/src/steps/40-export/connect.ts:64 (connectAction)
- scenario: Move Start over another box so Start covers part of it and Start is on top. Drag Start's handle, hold Ctrl to suspend snapping and release on the overlap. The pick skips Start and links the covered box. Releasing on the source should make no link.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/connect.ts
- size: function
- cause: source excluded before target picking
- confidence: sure

## A guide can prevent a drop on a visible box from connecting

- where: apps/guide-stoat/src/steps/40-export/connect.ts:92 (connectAction)
- scenario: Place a ruler guide just outside a box and release a connection drag just inside the box's edge, within the guide's snap reach and away from the center, with Shift up. The guide moves the endpoint outside the box and the drag creates nothing. The release should still connect to the box under the pointer when there is no box at the unconstrained snapped point.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/connect.ts
- size: function
- cause: release picks only at the snapped endpoint
- confidence: sure

## An open that finishes during a connection drag can attach the link to a replacement box

- where: apps/guide-stoat/src/steps/40-export/connect.ts:91 (connectAction)
- scenario: Start opening a saved Stoat document, then begin a connection from Start before the async file read completes. If it loads before release, the action retains the old start position and uses the old source id in the newly loaded scene. A release over another box can add a link to the new document's unrelated Start. The drag should drop when its source incarnation goes away.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/connect.ts
- size: function
- cause: source identity captured by reusable id
- confidence: likely

## Zoom In can zoom out after wheel or pinch zoom

- where: apps/guide-stoat/src/steps/40-export/commands.ts:14 (ZOOM_LIMITS)
- scenario: Zoom the main canvas to 600% using its wheel or pinch, which uses the kit default maximum of 800%, then click Zoom in. The command clamps the new zoom to 400%, so the picture gets smaller. Both input paths should use the same zoom limits.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/commands.ts, apps/guide-stoat/src/steps/40-export/Stoat.tsx
- size: line
- cause: command and canvas use different zoom maxima
- confidence: sure

## Toolbar zoom escapes the canvas pan limit

- where: apps/guide-stoat/src/steps/40-export/commands.ts:77 (zoomBy)
- scenario: Pan to the top limit, then click Zoom out. Keeping the canvas center fixed puts its top edge beyond the pan limit, and the command writes that view directly to controlled state. Wheel zoom goes through the canvas's clamp. Both paths should respect the same bounds.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/commands.ts, apps/guide-stoat/src/steps/40-export/Stoat.tsx
- size: function
- cause: direct controlled view write bypasses canvas clamp
- confidence: sure

## New and Open can leave an unrelated replacement box selected

- where: apps/guide-stoat/src/steps/40-export/Stoat.tsx:234 (StoatEditor)
- scenario: Select Start, then choose New or open a different Stoat file containing Start. Scene loading keeps selected ids that still pass selection rules, and this callback resets the fit and guides only, so Delete or Paint immediately targets the new Start. The document replacement should clear the old selection.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/Stoat.tsx
- size: line
- cause: selection survives loads by shared node id
- confidence: sure

## Fit Page and PDF remain enabled in a document with no pages

- where: apps/guide-stoat/src/steps/40-export/commands.ts:73 (useCommands)
- scenario: Open a saved Stoat document from before pages were introduced. Fit page is enabled but its handler can do nothing, and Pages as PDF is enabled but sends zero regions to the exporter, which rejects the request. The commands should report that they require a page, as SVG and PNG already do.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/commands.ts
- size: line
- cause: missing page availability guards
- confidence: sure

## Widening the sidebar can push it outside the chapter's embed

- where: apps/guide-stoat/src/steps/40-export/Stoat.tsx:275 (StoatEditor)
- scenario: In the guide's 832 px embed, drag the sidebar to its allowed width of 480 px. The main canvas remains 560 px wide and the unshrinkable panel needs another 480 px before the seam and padding, pushing panel controls beyond the frame. The canvas and panel should fit the available width or stack, as they do in the preceding chapter.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/Stoat.tsx, apps/guide-stoat/src/steps/40-export/Stoat.css, apps/guide-stoat/src/steps/40-export/Panels.tsx, apps/guide-stoat/src/steps/40-export/commands.ts
- size: design
- cause: fixed canvas beside a sidebar with an independent width
- confidence: sure

## The box color slider resets the fill's opacity

- where: apps/guide-stoat/src/steps/40-export/edits.ts:107 (boxWithColor)
- scenario: Open a Chapter 36 Stoat save with a half-opaque solid box fill and move that box's color slider. The new fill becomes fully opaque because the helper creates a fresh paint with only a color. The same box recolored with Chapter 40's Paint action retains its opacity.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/edits.ts
- size: line
- cause: replacing fill data to change only its color
- confidence: sure

## Add Page uses Letter size for the first page of an imported unpaged Stoat document

- where: apps/guide-stoat/src/steps/40-export/Stoat.tsx:157 (StoatEditor)
- scenario: Open an unpaged Stoat save from Chapter 18 and click Add Page. With no page to copy, the frame falls back to portrait Letter because Stoat passes no `firstPage` option. The first page should be the 600 × 300 sheet Stoat declares for Add Page.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/Stoat.tsx
- size: line
- cause: first-page size is left at the frame default
- confidence: sure

## Files read

apps/guide-stoat/src/steps/40-export/Stoat.tsx
apps/guide-stoat/src/steps/40-export/commands.ts
apps/guide-stoat/src/steps/40-export/connect.ts
apps/guide-stoat/src/steps/40-export/document.ts
apps/guide-stoat/src/steps/40-export/drawBox.ts
apps/guide-stoat/src/steps/40-export/edits.ts

<!-- done: 11 findings, files read: 6 -->
