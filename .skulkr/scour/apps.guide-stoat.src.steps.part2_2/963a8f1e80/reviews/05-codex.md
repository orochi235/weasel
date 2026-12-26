## The sidebar can shrink below its fixed-width overview
- where: apps/guide-stoat/src/steps/15-keys/Stoat.tsx:66 (StoatEditor sidebar sizing)
- scenario: In a wide frame, drag the panel seam to its 200 px minimum. The overview canvas stays 240 px wide, so at least 40 px no longer fits in the panel and viewing the whole overview requires horizontal scrolling. The minimum should accommodate the overview and the sidebar chrome.
- evidence: read
- severity: low
- size: function
- cause: sidebar minimum independent of overview width
- confidence: sure

## Resizing a box leaves its label centered in the old rectangle
- where: apps/guide-stoat/src/steps/15-keys/Stoat.tsx:94 (label)
- scenario: In kit move and resize mode, drag Start's right edge to double its width. Start's text remains centered 60 world units from the left instead of 120. The preset and snapping steps have the same fixed child pose for their initial boxes, and drawn boxes in steps 17, 19, and 22 retain their initial label dimensions too.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/17-presets/Stoat.tsx, apps/guide-stoat/src/steps/17-presets/BoxInsert.tsx, apps/guide-stoat/src/steps/19-snapping/Stoat.tsx, apps/guide-stoat/src/steps/19-snapping/BoxInsert.tsx, apps/guide-stoat/src/steps/22-editing/BoxInsert.tsx
- size: design
- cause: label child dimensions are set only at insertion
- confidence: sure

## Drawing in an entered group creates a top-level box in the snapping step
- where: apps/guide-stoat/src/steps/19-snapping/BoxInsert.tsx:29 (BoxInsert commit)
- scenario: Double-click the opening group to enter it, switch to Box, and draw inside it. The insert action resolves the entered group for snapping, but the commit creates a root node. Moving the group later leaves the new box behind. Chapter 17's box insert lands in the entered group and converts the world pose to its frame.
- evidence: read
- severity: medium
- size: function
- cause: hardcoded root parent and world pose
- confidence: sure

## A pending connection can attach to a replacement box after Open
- where: apps/guide-stoat/src/steps/19-snapping/connect.ts:62 (connectAction source)
- scenario: Save a document with Start moved. Choose that file, then begin a connection from Start before the file read finishes. If the read finishes during the drag, the action resolves the new document's Start by its reused id and can write a link there on release. Chapter 18 captures the source incarnation and drops the connection when that source is replaced.
- evidence: read
- severity: medium
- size: function
- cause: source validated by id and role only
- confidence: sure

## Open accepts node data that the box list cannot read
- where: apps/guide-stoat/src/steps/15-keys/file.ts:36 (openFromFile)
- scenario: Open a well-formed Weasel scene document with a mark on the boxes layer whose data is null. The envelope decoder checks the scene structure and casts its data to StoatData. Open replaces the live scene, and the next render's listedOf reads the mark's data.role and throws. Open should refuse the incompatible file before replacing the scene.
- evidence: read
- severity: medium
- size: function
- cause: unchecked application data at the file boundary
- confidence: sure

## The preset and snapping sidebars collapse in short frames
- where: apps/guide-stoat/src/steps/17-presets/Stoat.tsx:227 (StoatEditor body)
- scenario: Render the step in a wide frame whose height is almost entirely taken by the wrapping toolbar. The imported 16-tools CSS gives the body and the main column a zero minimum height. The 320 px stage and log overflow into the application's scroll area while the stretched sidebar is squeezed into the toolbar's remaining height. Scrolling the application to the canvas does not give the sidebar room to show its panels. Step 19 uses the same CSS and layout.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/Stoat.css
- size: line
- cause: flex row can shrink below its nonshrinking canvas content
- confidence: likely

## The snapping step can throw when a box draw finishes on a newly locked layer
- where: apps/guide-stoat/src/steps/19-snapping/BoxInsert.tsx:29 (BoxInsert commit)
- scenario: Begin a box draw, then lock the boxes layer in Paint order with a second input before releasing. The commit always submits an insert into boxes, and the default commit adapter calls scene.add, which throws for a locked layer. The dep should return null so the insert action treats the release as refused.
- evidence: read
- severity: medium
- size: line
- cause: no commit-time lock check
- confidence: sure

## Rounded boxes are pickable in their empty corners
- where: apps/guide-stoat/src/steps/19-snapping/drawBox.ts:21 (BOX_PAINTER)
- scenario: At 100%, click one world unit inside Start's upper-left pose corner, where the 10-unit rounding leaves no box ink. The painter has no silhouette, so the point picker accepts the pose hit and selects Start. Chapter 18's painter supplies the rounded path to both paint and pick.
- evidence: read
- severity: low
- size: line
- cause: the painted path is missing from the shape's picking contract
- confidence: sure

## Center snapping can preview one endpoint and commit a different one
- where: apps/guide-stoat/src/steps/19-snapping/connect.ts:88 (connectAction onEnd)
- scenario: Overlap two boxes so the lower box's center is inside the upper box but their centers are distinct. Drag from a third box to the lower box's center until the center mark appears there. The center source offers the lower center without checking what covers it. On release boxAt picks the upper box at that point and the link jumps to its center. The committed endpoint should agree with the preview.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/19-snapping/centers.ts
- size: function
- cause: snap candidate and release pick resolve targets independently
- confidence: sure

## Editing a box label in the last operation can reparent the box
- where: apps/guide-stoat/src/steps/22-editing/BoxInsert.tsx:39 (BoxInsert commit)
- scenario: Enter the opening group, draw a box, and leave the group without changing the active tool or history. Edit Label in the last operation panel. The insert action supplies the original parent as ends.parent when replaying, but BoxInsert looks up the currently entered group again and now creates a root box. The replay should keep its original parent.
- evidence: read
- severity: medium
- size: function
- cause: replay's pinned insert site is ignored
- confidence: likely

## Editing the last draw can apply unrelated changes to box colors
- where: apps/guide-stoat/src/steps/22-editing/BoxInsert.tsx:50 (BoxInsert commit)
- scenario: Draw a box, change the New boxes fill in Preferences, and then change the last draw's Label. The preference change writes no scene history, so the last operation still replays the draw. Its commit reads the current default fill and repaints the previous box even though the only operation parameter changed was its label.
- evidence: read
- severity: low
- size: design
- cause: replay reads live style defaults in place of the original draw's values
- confidence: likely

## Files read

apps/guide-stoat/src/steps/15-keys/Stoat.css
apps/guide-stoat/src/steps/15-keys/Stoat.tsx
apps/guide-stoat/src/steps/15-keys/arrange.ts
apps/guide-stoat/src/steps/15-keys/commands.ts
apps/guide-stoat/src/steps/15-keys/file.ts
apps/guide-stoat/src/steps/15-keys/menus.ts
apps/guide-stoat/src/steps/15-keys/move.ts
apps/guide-stoat/src/steps/17-presets/BoxInsert.tsx
apps/guide-stoat/src/steps/17-presets/DispatchLog.tsx
apps/guide-stoat/src/steps/17-presets/Stoat.tsx
apps/guide-stoat/src/steps/17-presets/menus.ts
apps/guide-stoat/src/steps/17-presets/preset.ts
apps/guide-stoat/src/steps/17-presets/tools.ts
apps/guide-stoat/src/steps/19-snapping/BoxInsert.tsx
apps/guide-stoat/src/steps/19-snapping/Stoat.tsx
apps/guide-stoat/src/steps/19-snapping/centers.ts
apps/guide-stoat/src/steps/19-snapping/connect.ts
apps/guide-stoat/src/steps/19-snapping/drawBox.ts
apps/guide-stoat/src/steps/19-snapping/handle.ts
apps/guide-stoat/src/steps/19-snapping/preset.ts
apps/guide-stoat/src/steps/19-snapping/rulers.ts
apps/guide-stoat/src/steps/22-editing/BoxInsert.tsx
apps/guide-stoat/src/steps/22-editing/Preferences.tsx
apps/guide-stoat/src/steps/22-editing/Stoat.css

<!-- done: 11 findings, files read: 24 -->
