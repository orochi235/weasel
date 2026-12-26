## Connection snapping can advertise a box the drop cannot select
- where: apps/guide-stoat/src/steps/40-export/connect.ts:77 (connectAction.start)
- scenario: Overlap two destination boxes so the back box's center sits just inside the front box's edge, with the front box's own center farther away. Drag a connection near the back box's center. BOX_CENTERS offers that covered center and the preview can snap to it, but boxAt at the same point resolves to the front box. The offered center should agree with the drop pick.
- evidence: read
- severity: medium
- size: line
- cause: snap source omits the drop picker
- confidence: sure

## Zoom in can zoom out
- where: apps/guide-stoat/src/steps/40-export/commands.ts:76 (useCommands)
- scenario: Use the main canvas wheel or pinch to reach 500%, then run Zoom in. The camera's default maximum is 800%, but the command clamps its result to 400%, shrinking the drawing instead of enlarging it.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/Stoat.tsx
- size: function
- cause: command and canvas use different zoom limits
- confidence: sure

## Zoom commands can bypass the page run's pan limits
- where: apps/guide-stoat/src/steps/40-export/commands.ts:76 (useCommands)
- scenario: Pan to the left limit at high zoom, then run Zoom out while the page run is still wider than the visible world rectangle. Zooming about the canvas center moves the visible left edge past the limit. The command writes the controlled view directly, which useCanvasView adopts without clamping at unchanged bounds and dimensions. Canvas input clamps the same zoom.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/Stoat.tsx
- size: function
- cause: controlled view update bypasses bounds clamp
- confidence: sure

## New carries selection into an unrelated document
- where: apps/guide-stoat/src/steps/40-export/commands.ts:38 (useCommands)
- scenario: Select Work and run New. The new scene creates another Work with the same id. loadState retains legal selection ids, and the replacement callback only fits the page and clears guides. A subsequent Delete therefore deletes Work in the new document without the user selecting it there. Opening a saved document with matching ids has the same issue.
- evidence: read
- severity: medium
- size: function
- cause: document replacement leaves selection ids
- confidence: sure

## Page-less files offer a PDF export that always fails
- where: apps/guide-stoat/src/steps/40-export/commands.ts:73 (useCommands)
- scenario: Open an earlier Stoat document saved before pages were introduced. Open accepts its snapshot, but Pages as PDF remains enabled and sends an empty page list to exportRegions, which throws. The command should be unavailable with a reason, as the single-page exports are in the same state.
- evidence: read
- severity: low
- size: line
- cause: missing empty-page availability check
- confidence: sure

## Fit page silently does nothing in a page-less document
- where: apps/guide-stoat/src/steps/40-export/commands.ts:82 (useCommands)
- scenario: Open a saved Stoat document from before pages were introduced and activate Fit page. The command is shown as available and runs, but pages.shown is null and it performs no fit or feedback.
- evidence: read
- severity: low
- size: line
- cause: missing page availability check
- confidence: sure

## A connection can commit against a replacement source box
- where: apps/guide-stoat/src/steps/40-export/connect.ts:90 (connectAction.start)
- scenario: Start an Open whose file read is still pending, then drag Start's connection handle. Let the file finish loading a document that also contains a node named start, then release over one of its boxes. The ongoing action retains the original id and center, and commits a link in the newly opened document. The source's incarnation changed, so the old gesture should end without an edit.
- evidence: read
- severity: medium
- size: function
- cause: gesture retains a source id without its incarnation
- confidence: likely

## A ruler guide can prevent a drop on a box
- where: apps/guide-stoat/src/steps/40-export/connect.ts:92 (connectAction.start)
- scenario: Put a vertical ruler guide a few pixels outside a box's side. With Shift released, drop a connection just inside that side, away from the box's center. The pointer is on the box, but the guide snaps the endpoint out of it and boxAt only tests that snapped point, so no link is created. The unmodified drop should still accept the box at the pointer when the guide lands on empty space.
- evidence: read
- severity: medium
- size: line
- cause: snapped miss discards a valid pointer hit
- confidence: sure

## SVG and PNG can export a hidden page
- where: apps/guide-stoat/src/steps/40-export/commands.ts:66 (useCommands)
- scenario: Hide the current page through the Paint order panel. The canvas removes its paper and contents, but usePages still considers its placed rectangle and can return it as pages.shown. Page as SVG and Page as PNG remain enabled and export the hidden page's region, potentially producing only a paper-colored image. The commands describe the page in view and should check the same visibility as the canvas.
- evidence: read
- severity: medium
- size: function
- cause: geometric page lookup ignores scene visibility
- confidence: sure

## The fixed-size canvas and sidebar overflow narrow workspaces
- where: apps/guide-stoat/src/steps/40-export/Stoat.tsx:275 (StoatEditor)
- scenario: Open the chapter in a 390px-wide viewport. The canvas alone occupies 560 CSS pixels, and Stoat places the non-shrinking sidebar and resize handle in the same flex row. The workspace extends past the viewport, forcing sideways navigation to reach controls instead of fitting the canvas and panels into the available width.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/Stoat.css, apps/guide-stoat/src/steps/40-export/commands.ts, apps/guide-stoat/src/steps/40-export/Panels.tsx
- size: design
- cause: fixed canvas dimensions in an unstacked layout
- confidence: sure

## The opening box labels keep their old layout when the boxes resize
- where: apps/guide-stoat/src/steps/40-export/document.ts:51 (label)
- scenario: Select Start and drag its bottom resize edge up to a height of 40. The box's own pose changes, but its label is a child with a fixed 120 by 80 layout rectangle. The resize writes the selected box and holds its contents in place. Start's text remains vertically centered at about 40 units from the top, on the new bottom edge, instead of centering in the resized box. Add box creates labels with the same fixed layout.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/edits.ts, apps/guide-stoat/src/steps/40-export/BoxInsert.tsx
- size: design
- cause: label size is stored independently of its box
- confidence: sure

## The box color slider resets fill opacity
- where: apps/guide-stoat/src/steps/40-export/edits.ts:107 (boxWithColor)
- scenario: Open a Stoat scene containing a box with a solid fill at 50% opacity, which BoxData accepts and Save preserves. Moving Start's color slider to a different swatch replaces the fill with an opaque solid. Applying a different swatch via Stoat's Paint action preserves the opacity through paintWithColor, so the two color controls disagree.
- evidence: read
- severity: low
- size: line
- cause: replaces the fill instead of recoloring its paint
- confidence: sure

## Files read

apps/guide-stoat/src/steps/40-export/Stoat.tsx
apps/guide-stoat/src/steps/40-export/commands.ts
apps/guide-stoat/src/steps/40-export/connect.ts
apps/guide-stoat/src/steps/40-export/document.ts
apps/guide-stoat/src/steps/40-export/drawBox.ts
apps/guide-stoat/src/steps/40-export/edits.ts

<!-- done: 12 findings, files read: 6 -->
