## A canceled stencil carry leaves a pointer session behind when the palette unmounts
- where: apps/guide-stoat/src/steps/40-export/StencilPalette.tsx:117 (press)
- scenario: Start a stencil carry, press Escape while still holding the pointer, then unmount the palette. Escape removes the carry from the tracked set and opens a second session that the unmount cleanup cannot cancel. That session retains the removed row and its document listeners until a later pointer event or blur, and a later release can still install a click suppressor after teardown. Unmount should close both kinds of session.
- evidence: read
- severity: low
- fix:
- size: function
- cause: release watcher omitted from teardown
- confidence: sure

## The frame readout keeps displaying a detached canvas's count
- where: apps/guide-stoat/src/steps/40-export/FrameReadout.tsx:23 (FrameReadout)
- scenario: Render the readout with a canvas that paints 12 nodes, then pass null when detaching it while the readout stays mounted. The old subscription is removed, but the output keeps reporting 12 against the current total indefinitely. A replacement canvas likewise inherits the old count until it paints. The output should wait for a frame from the current canvas.
- evidence: read
- severity: low
- fix:
- size: function
- cause: frame state is unkeyed by canvas
- confidence: sure

## The Box tool inserts outside an entered group
- where: apps/guide-stoat/src/steps/40-export/BoxInsert.tsx:38 (BoxInsert)
- scenario: Double-click a group with the Select tool to enter it, switch to the Box tool and draw on the same page. The insert gesture scopes snapping to the entered group via the insertInto dep, but the commit passes only the press point to insertSite. The new box becomes a sibling of the group and sits outside the current edit scope. An entered group that admits the insert should receive the box just as the gesture's site calculation expects.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: commit drops insertion container and admission deps
- confidence: sure

## The sidebar resize seam moves opposite the pointer in RTL
- where: apps/guide-stoat/src/steps/40-export/Panels.tsx:42 (Panels)
- scenario: Render Stoat under dir="rtl". The flex row puts the sidebar to the left of its seam. Drag the seam right to make that left pane wider, or press Right while focused on the seam. The unconditional invert decreases the width and moves the seam left. The direction of the resize should follow the physical position of the pane.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hard-coded resize sign in a direction-sensitive layout
- confidence: sure

## A long page name can erase the box name and still be clipped
- where: apps/guide-stoat/src/steps/40-export/Stoat.css:186 (.stoat-list-page)
- scenario: Rename a page in PageStrip to a name wider than the sidebar and open the Boxes tab. ItemList rows inherit nowrap and clip overflow. The page text cannot shrink, so it can squeeze the box name to zero and then clip itself without an ellipsis. Both names should retain space and truncate within the row.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded nonshrinking page label
- confidence: sure

## The color slider announces the starting swatch throughout a pointer preview
- where: apps/guide-stoat/src/steps/40-export/BoxColorSlider.tsx:31 (BoxColorSlider)
- scenario: Drag the Start color slider from blue to orange and hold it before releasing. The thumb value and canvas preview move to orange, but the thumb's aria-valuetext stays blue until commit. The slider's draft updates the numeric value while retaining the supplied valueText, which was computed from the stored box. The accessible value should describe the swatch being previewed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: static thumb text derived from the committed fill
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

<!-- done: 6 findings, files read: 8 -->
