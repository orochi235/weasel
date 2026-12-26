## The overview is wider than the sidebar at its minimum width
- where: apps/guide-stoat/src/steps/15-keys/Stoat.tsx:66 (SIDE)
- scenario: Drag the sidebar seam to its minimum in a wide frame, or resize the frame to a 380 px content width. The sidebar can be 200 px wide while its overview canvas is fixed at 240 px, so the overview overflows its panel and requires horizontal scrolling. The sidebar minimum and stacking threshold need to account for the overview and sidebar chrome.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/15-keys/Stoat.css
- size: function
- cause: sidebar minimum ignores fixed overview width
- confidence: sure

## Chapter 17's dispatch log misses the input that first activates the overview
- where: apps/guide-stoat/src/steps/17-presets/DispatchLog.tsx:75 (DispatchLog)
- scenario: In a production build, zoom with Ctrl+wheel over the overview while the main canvas is active. The overview resolves the wheel synchronously, before the log's effect can switch its watch to the overview's trace. The unwatched trace drops the wheel record, so the first zoom is missing from the log.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/17-presets/Stoat.tsx
- size: function
- cause: recording starts in an effect after active-scope changes
- confidence: sure

## Chapter 17's dispatch log collapses in a short frame
- where: apps/guide-stoat/src/steps/17-presets/Stoat.tsx:227 (StoatEditor)
- scenario: Open the demo in a short frame at a width where the sidebar stays beside the canvas, then produce a dispatch. The imported Step 16 stylesheet lets the body, main column, and log all shrink to zero minimum height. The fixed 320 px stage and toolbar consume the space, leaving the log with a zero-height scrollport, so scrolling the surrounding page cannot reveal its records.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/Stoat.css
- size: line
- cause: zero minimum height for the log and its ancestors
- confidence: sure

## Chapter 19 draws boxes outside the entered group
- where: apps/guide-stoat/src/steps/19-snapping/BoxInsert.tsx:29 (BoxInsert)
- scenario: Enter the Work and Done group, choose Box, and draw inside it. Chapter 18 inserts the new box into the entered group and converts its pose to the group's frame. Chapter 19 hardcodes a root insert, so moving or hiding the group leaves the new box behind.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: root and layer hardcoded in insert override
- confidence: sure

## Chapter 19 can attempt to draw a box onto a layer locked during the drag
- where: apps/guide-stoat/src/steps/19-snapping/BoxInsert.tsx:28 (BoxInsert)
- scenario: Begin a box drag and lock the boxes layer in Paint order with another input before releasing. The commit passes an insert on that layer to applyBatch, whose scene writer throws on locked-layer insertion. The dep should refuse the insert with null, as Chapter 18's override does.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: destination lock is unchecked at commit
- confidence: sure

## A connection drag can link a replacement box with the same ID
- where: apps/guide-stoat/src/steps/19-snapping/connect.ts:62 (connectAction)
- scenario: Start a drag from Start while an Open file is still loading, let that file replace the scene with another saved Stoat document that also has a Start box, then release over Work. The release resolves Start by ID and can create a link in the new document. The Chapter 18 behavior tracks the original incarnation and refuses when it has left the scene.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: source identity checked by ID and role alone
- confidence: likely

## A guide can make a connector drop on a box create no link
- where: apps/guide-stoat/src/steps/19-snapping/connect.ts:88 (connectAction)
- scenario: At 100%, place a vertical guide several pixels outside Start's left edge. Drag a connection from Work and release just inside that edge, near mid-height and far from Start's center. The guide can pull the snapped endpoint outside pick tolerance, so the release resolves no box even though the pointer is over Start. An unconstrained drop can fall back to the box under the release point when the snapped point has no box.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: snapped endpoint is the sole drop query
- confidence: sure

## The center snap can advertise a box the release cannot link
- where: apps/guide-stoat/src/steps/19-snapping/centers.ts:24 (BOX_CENTERS.collect)
- scenario: Move two target boxes so the foreground box covers the background box's center, with their centers more than 24 screen pixels apart. Drag a connection from a third box to the covered center. The source offers that center and displays its glyph, then the release picks the foreground box and draws the committed link to its different center. Centers should be offered only where the drop pick resolves to the same box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/19-snapping/connect.ts
- size: function
- cause: snap candidates use scene gates while commit uses the topmost pick
- confidence: sure

## Chapter 19's dispatch log collapses in a short frame
- where: apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:258 (StoatEditor)
- scenario: Use a short frame at a width where the overview stays beside the main canvas. The palette and fixed-height canvas leave no room for the dispatch log. The imported stylesheet lets the log shrink to zero, so even scrolling the outer page leaves the records inaccessible.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/Stoat.css
- size: line
- cause: zero minimum height for the log and its ancestors
- confidence: sure

## Editing the last box operation can move the box to a different parent
- where: apps/guide-stoat/src/steps/22-editing/BoxInsert.tsx:37 (BoxInsert)
- scenario: Draw a box inside an entered group, leave the group, then change the label or stroke width in the Last Operation panel. The insert replay passes the original parent in ends.parent. BoxInsert drops it and reads the live insertInto instead, so replay can replace the grouped box with a root box. The replay should preserve the recorded parent and refuse if that parent is no longer writable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: insert site ignores the replay's pinned parent
- confidence: sure

## The Last Operation panel covers the Arrange key hints on a narrow canvas
- where: apps/guide-stoat/src/steps/22-editing/Stoat.css:171 (.stoat-last-operation)
- scenario: Narrow the main stage to about 160 px by widening the sidebar, draw a box to show Last Operation, then press A with the canvas holding the keys. The 260 px panel shrinks to nearly the whole stage width and is placed at the same bottom edge as the keymap hint. It covers the hint instead of leaving the Arrange keys readable.
- evidence: read
- severity: low
- fix:
- size: function
- cause: independent bottom-corner overlays have no shared space constraint
- confidence: sure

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
