## Drawing a box bypasses the group the user entered
- where: apps/guide-stoat/src/steps/40-export/BoxInsert.tsx:38 (BoxInsert)
- scenario: Enter a group on a page, then draw a box inside it. The insert action resolves the entered group for the gesture, but the commit calls insertSite with only the press point, so the new box and its label end up outside the group. They should be inserted into the entered container if it admits them.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/BoxInsert.tsx
- size: function
- cause: insertInto and canDropInto deps ignored at commit
- confidence: sure

## A canceled stencil press leaves a pointer session alive after unmount
- where: apps/guide-stoat/src/steps/40-export/StencilPalette.tsx:117 (StencilPalette)
- scenario: Start carrying a stencil, press Escape while holding the pointer, then unmount the palette. Escape removes the carry from live and installs a second document-level pointer session. Unmount cannot cancel that session. A subsequent release can still arm a window-wide click suppressor after the palette is gone.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/StencilPalette.tsx
- size: function
- cause: untracked post-cancel pointer session
- confidence: sure

## Locking the boxes layer makes stencil insertion attempt a forbidden write
- where: apps/guide-stoat/src/steps/40-export/BoxInsert.tsx:29 (BoxInsert)
- scenario: Lock the boxes layer from the Order panel, then activate a stencil. The stencil content handler calls commit directly. BoxInsert still submits an insert on boxes, which the scene's add guard rejects with a locked-layer error. The dep should decline the insertion before submitting the batch.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/BoxInsert.tsx
- size: line
- cause: hard-coded destination without a lock check
- confidence: sure

## A picture dropped off-page can disappear from the Boxes list
- where: apps/guide-stoat/src/steps/40-export/BoxInsert.tsx:30 (BoxInsert)
- scenario: Unlock the backdrop layer in Order, then drop an image onto the pasteboard. The delegated insert uses the first unlocked layer for a root, so it inserts the image on backdrop even though the covering dep advertises boxes. SelectionList enumerates only boxes-layer nodes and omits the picture.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/BoxInsert.tsx
- size: function
- cause: delegated commit ignores the covering dep's layer
- confidence: sure

## The color slider speaks the previous color during a drag
- where: apps/guide-stoat/src/steps/40-export/BoxColorSlider.tsx:26 (BoxColorSlider)
- scenario: Drag Start's color slider from blue to purple. The override previews purple and the slider updates aria-valuenow, but its draft thumb carries the valueText populated from the stored blue fill. The accessible value should describe purple until the drag commits or cancels.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/BoxColorSlider.tsx
- size: function
- cause: swatch text is derived only from committed data
- confidence: sure

## The frame readout counts offscreen nodes as painted when culling is off
- where: apps/guide-stoat/src/steps/40-export/FrameReadout.tsx:25 (FrameReadout)
- scenario: Open the large document, turn on Frame readout, turn off Cull offscreen nodes, and view one page. The scene layer records origins before rendering, including nodes from other pages whose geometry lies outside the viewport. The number labeled Painted measures nodes processed by scene layers and can exceed the number that actually drew in the frame. The label should identify the metric being counted or use a paint metric.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/FrameReadout.tsx
- size: line
- cause: origin records treated as visible paint
- confidence: sure

## The frame readout retains the last canvas's count after its ref clears
- where: apps/guide-stoat/src/steps/40-export/FrameReadout.tsx:23 (FrameReadout)
- scenario: After a frame arrives, change the canvas prop to null while keeping the readout mounted, or replace the canvas before its first paint. The old listener is removed, but Painted still displays its count with the current total until another canvas paints. A readout with no frame for its current canvas should show Waiting for a frame.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/FrameReadout.tsx
- size: function
- cause: stored count has no canvas identity
- confidence: sure

## A long page title crowds the box name out of the Boxes tab
- where: apps/guide-stoat/src/steps/40-export/Stoat.css:186 (.stoat-list-page)
- scenario: Rename a page to a title wider than the sidebar, then open Boxes. The page name cannot shrink or wrap because the ItemList row uses nowrap and the page span has flex-shrink zero. The box name can shrink to zero and the row clips the page name at its edge. Both names should retain visible space and truncate within the row.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/Stoat.css
- size: line
- cause: page label has an unbounded nonshrinking width
- confidence: sure

## Changing the Start box's color resets its fill opacity
- where: apps/guide-stoat/src/steps/40-export/BoxColorSlider.tsx:43 (BoxColorSlider)
- scenario: Set Start's solid fill to 50% opacity in the inspector, then change the swatch using Start's color slider. Both preview and commit replace the paint with a color-only value, making the box opaque. The color slider should change the swatch while retaining the opacity the inspector set.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/edits.ts
- size: line
- cause: color replacement rebuilds the entire fill
- confidence: sure

## Group names in Boxes expose the internal IDs of links
- where: apps/guide-stoat/src/steps/40-export/SelectionList.tsx:33 (nameOf)
- scenario: Group two boxes and their connecting link. The group row uses the link's generated scene ID as a third display name because it recurses into every child, including links that have no Boxes row. The group name should summarize the listed members, as the preceding guide step's group naming test expects.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/SelectionList.tsx
- size: function
- cause: group labels skip the row inclusion predicate
- confidence: sure

## Switching from Shift-click to Shift-arrow moves the range anchor
- where: apps/guide-stoat/src/steps/40-export/SelectionList.tsx:79 (SelectionList)
- scenario: With four consecutive selectable rows A through D, click B, Shift-click D, then press Shift+Up with focus on D. Shift-click selects B through D using the selection API's anchor at B. ItemList moved its own anchor to D on the click, so Shift+Up selects C through D instead of shrinking the range to B through C.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/SelectionList.tsx, packages/ui/src/components/ItemList/useRowInput.ts
- size: design
- cause: separate anchors for pointer and keyboard range selection
- confidence: sure

## Files read

apps/guide-stoat/src/steps/40-export/BoxColorSlider.tsx
apps/guide-stoat/src/steps/40-export/BoxInsert.tsx
apps/guide-stoat/src/steps/40-export/FrameReadout.tsx
apps/guide-stoat/src/steps/40-export/Inspector.tsx
apps/guide-stoat/src/steps/40-export/Panels.tsx
apps/guide-stoat/src/steps/40-export/SelectionList.tsx
apps/guide-stoat/src/steps/40-export/StencilPalette.tsx
apps/guide-stoat/src/steps/40-export/Stoat.css

<!-- done: 11 findings, files read: 8 -->
