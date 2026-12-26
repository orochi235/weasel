## Zoom buttons can reverse the direction of zoom
- where: apps/guide-stoat/src/steps/40-export/commands.ts:77 (zoomBy)
- scenario: Zoom in past 400% with the canvas wheel, then click Zoom in. The command clamps the scale down to 400%, shrinking the page on a zoom-in request. The input routes should share a zoom range.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/Stoat.tsx
- size: function
- cause: separate command and canvas zoom limits
- confidence: sure

## Connect can snap to one box and then link a different box
- where: apps/guide-stoat/src/steps/40-export/connect.ts:76 (connectAction)
- scenario: Cover a target box's center with the edge of a second box, then drag from a third box near the covered center. The center source still offers and marks the covered box's center. Releasing on that snap links the covering box because the drop picks the topmost box there. Only centers whose box wins the drop pick should be offered.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: center source has no drop-pick predicate
- confidence: sure

## Connect can drop through its own source box
- where: apps/guide-stoat/src/steps/40-export/connect.ts:64 (boxAt)
- scenario: Overlap two boxes, select the upper box, then Ctrl-drag its connector handle back onto the overlapping part of that same box. The picker skips the source and creates a link to the lower box, even though the pointer was released on the original box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source is excluded before picking the topmost box
- confidence: sure

## Changing a box's color with the slider resets its fill opacity
- where: apps/guide-stoat/src/steps/40-export/edits.ts:107 (boxWithColor)
- scenario: Open a Stoat file containing a box with a solid paint at 50% opacity, as constructed in the Chapter 36 paint test, then move the box color slider. The slider previews and commits a fresh opaque fill. Changing hue should preserve the existing fill opacity, as Stoat's Paint command does.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: color replacement discards existing fill and paint fields
- confidence: sure

## New and Open can leave a different document's objects selected
- where: apps/guide-stoat/src/steps/40-export/Stoat.tsx:234 (StoatEditor)
- scenario: Select Work and choose New. The replacement has a fresh Work with the same ID, and scene.loadState keeps legal selected IDs. The new Work stays selected and a subsequent Delete can remove it. The document replacement callback should clear selection with the guides.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/commands.ts
- size: line
- cause: document replacement leaves selection keyed by reused IDs
- confidence: sure

## Toolbar zoom can move the camera past its pan limits
- where: apps/guide-stoat/src/steps/40-export/commands.ts:76 (zoomBy)
- scenario: Pan against the left limit at 100%, then click Zoom out. Centered zoom moves the left edge another 70 world units left. This direct state write bypasses the canvas input clamp, so the camera shows past the declared pan limit until another input clamps it.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/Stoat.tsx
- size: function
- cause: direct controlled camera write skips bounds clamp
- confidence: sure

## Fit page and PDF export stay enabled in a document without pages
- where: apps/guide-stoat/src/steps/40-export/commands.ts:73 (useCommands)
- scenario: Open a document saved by the pre-pages Chapter 11 app. Fit page is enabled and does nothing, and Pages as PDF is enabled and passes an empty regions list to the exporter, which rejects. Both commands should report that they need a page, as the SVG and PNG commands do.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing page availability guards
- confidence: sure

## A ruler guide can make a release inside a box create no link
- where: apps/guide-stoat/src/steps/40-export/connect.ts:92 (connectAction)
- scenario: Place a vertical ruler guide just outside a target box, then drag a connection to the edge of that box within snap reach of the guide, with Shift released. The line snaps off the box and the action drops the connection even though the pointer is over the box. The release should fall back to the box under the pointer when a guide pulls the end onto empty space.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drop checks only the snapped point
- confidence: sure

## A connection drag can commit after the source box has been replaced
- where: apps/guide-stoat/src/steps/40-export/connect.ts:89 (connectAction)
- scenario: Start a connection from Start, replace the document with New during the drag, then release over Work. The action still uses the original press and attaches the link to the replacement Start because the new document reuses the same ID. A deleted source also leaves a stale overlay until release. The drag should stop drawing and committing once the pressed node is gone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: start caches a point and ID without checking node incarnation
- confidence: likely

## Add box edits a lane on another page
- where: apps/guide-stoat/src/steps/40-export/edits.ts:36 (laneOf)
- scenario: Go to Page 2 in the initial document and press B. The enabled action inserts a box into the lane on Page 1 while Page 2 stays in view. The action's stated requirement is a lane in view.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/Stoat.tsx
- size: function
- cause: scene visibility is used as viewport visibility
- confidence: sure

## The editor's fixed canvas pushes the sidebar off narrow displays
- where: apps/guide-stoat/src/steps/40-export/Stoat.tsx:275 (StoatEditor)
- scenario: Open the editor in a 390-pixel-wide browser window. The main column must hold the 560-pixel canvas, and the nonshrinking sidebar stays beside it. The right side of the canvas and the sidebar lie beyond the window. The editor should fit the canvas to the available width and stack the sidebar when both columns cannot fit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/Stoat.css, apps/guide-stoat/src/steps/40-export/commands.ts
- size: design
- cause: fixed canvas dimensions and no narrow layout
- confidence: sure

## Add Page uses the editor's generic paper size for a pageless Stoat document
- where: apps/guide-stoat/src/steps/40-export/Stoat.tsx:157 (StoatEditor)
- scenario: Open a valid pre-pages Stoat save and add its first page. Stoat does not pass usePages a firstPage size, so the app adds a portrait Letter page despite document.ts specifying 600 by 300 for Add Page's default. The first page should use the Stoat size, with later pages continuing to inherit a neighbor's size.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing firstPage option
- confidence: sure

## Files read

apps/guide-stoat/src/steps/40-export/Stoat.tsx
apps/guide-stoat/src/steps/40-export/commands.ts
apps/guide-stoat/src/steps/40-export/connect.ts
apps/guide-stoat/src/steps/40-export/document.ts
apps/guide-stoat/src/steps/40-export/drawBox.ts
apps/guide-stoat/src/steps/40-export/edits.ts
<!-- done: 12 findings, files read: 6 -->
