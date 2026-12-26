## A straight box drag inserts a box with no area
- where: apps/guide-stoat/src/steps/21-surfaces/BoxInsert.tsx:37 (BoxInsert)
- scenario: With snapping off, drag the Box tool horizontally or vertically past its drag threshold and release. The insert action passes bounds with one zero dimension, and the custom dep inserts and selects both a degenerate box and its label. A rectangle insert should decline empty bounds and let the action restore the prior selection.
- evidence: read
- severity: medium
- size: line
- cause: custom commit omits the nonempty extent check
- confidence: sure

## Replaying a box insert ignores its original group
- where: apps/guide-stoat/src/steps/21-surfaces/BoxInsert.tsx:38 (BoxInsert)
- scenario: Draw a box inside an entered group, leave the group without editing the scene, then change the draw's stroke width in the last-operation panel. The insert replay supplies the original parent in ends.parent, but the custom dep reads the current insert scope and makes a root box. Editing the stroke should keep the original parent.
- evidence: read
- severity: medium
- size: function
- cause: replay's pinned parent is dropped
- confidence: sure

## Changing a draw's label also applies new-box colors retroactively
- where: apps/guide-stoat/src/steps/21-surfaces/BoxInsert.tsx:49 (BoxInsert)
- scenario: Draw a box, change New boxes → Fill in Preferences, then edit Label in the still-open last-operation panel. The replay reads the new fill, recoloring the existing box as well as changing its label. The preference should apply to subsequent draws and the label edit should preserve the box's original colors.
- evidence: read
- severity: medium
- size: design
- cause: replay reads current preferences instead of the original draw's colors
- confidence: sure

## A connection drag can survive replacement of its source box
- where: apps/guide-stoat/src/steps/21-surfaces/connect.ts:85 (connectAction)
- scenario: Start a connection from Start while Open is still reading a file, let the file replace the scene, then release over a box in the loaded document. The drag can commit a link using the old source id and center even if that id is missing or belongs to a different box. Chapter 18 documents that replacing the source invalidates the drag.
- evidence: read
- severity: medium
- size: function
- cause: source incarnation is never checked after the drag begins
- confidence: sure

## Moving the source during a connection drag leaves the line anchored to its old center
- where: apps/guide-stoat/src/steps/21-surfaces/connect.ts:77 (connectAction)
- scenario: Start a connection from Work, invoke Turn group on another input during the drag, then release over another box. The preview and the new link both use Work's original center, missing the moved box's current center. The guide documents reading the source center afresh.
- evidence: read
- severity: medium
- size: function
- cause: source center captured once and reused at release
- confidence: likely

## The overview overflows the stacked sidebar in narrow frames
- where: apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx:291 (StoatEditor)
- scenario: Open the chapter in a 240 CSS pixel frame. App padding and the sidebar border leave less than 240 pixels for the stacked Overview, but its canvas keeps its fixed width and requires horizontal scrolling. The full overview should fit the available panel width.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/21-surfaces/Stoat.css
- size: function
- cause: fixed-width overview inside a fluid stacked sidebar
- confidence: sure

## A connection can snap through its source to a covered box
- where: apps/guide-stoat/src/steps/21-surfaces/connect.ts:53 (connectAction)
- scenario: Move Start over Work's center and bring Start to the front, then drag Start's connection handle back over the overlap. The pick excludes Start before finding the topmost box, so Work's covered center can pull the drag and a release on Start can write a link. A box whose center is under another box should offer no center, and releasing on the source should create no link.
- evidence: read
- severity: medium
- size: function
- cause: source excluded before resolving the topmost box
- confidence: sure

## The sidebar's width cap reserves one pixel too little for the resize handle
- where: apps/guide-stoat/src/steps/21-surfaces/sideFit.ts:7 (useSideFit)
- scenario: In a side-by-side layout where the frame caps the sidebar width, press End on the resize handle. The fit subtracts a four-pixel seam, but the handle is four CSS pixels wide plus a one-pixel border in Stoat. The stage drops to 159 pixels, below its 160-pixel minimum. The stacked-layout threshold is off by the same pixel.
- evidence: read
- severity: low
- size: line
- cause: seam width omits the handle's border
- confidence: sure

## Files read

apps/guide-stoat/src/steps/21-surfaces/BoxInsert.tsx
apps/guide-stoat/src/steps/21-surfaces/Preferences.tsx
apps/guide-stoat/src/steps/21-surfaces/Stoat.css
apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx
apps/guide-stoat/src/steps/21-surfaces/centers.ts
apps/guide-stoat/src/steps/21-surfaces/connect.ts
apps/guide-stoat/src/steps/21-surfaces/menus.ts
apps/guide-stoat/src/steps/21-surfaces/prefs.ts
apps/guide-stoat/src/steps/21-surfaces/preset.ts
apps/guide-stoat/src/steps/21-surfaces/properties.ts
apps/guide-stoat/src/steps/21-surfaces/rulers.ts
apps/guide-stoat/src/steps/21-surfaces/sideFit.ts
apps/guide-stoat/src/steps/21-surfaces/tools.ts

<!-- done: 8 findings, files read: 13 -->
