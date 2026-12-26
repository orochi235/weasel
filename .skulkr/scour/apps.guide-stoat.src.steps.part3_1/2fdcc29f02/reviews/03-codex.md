## The overview omits the document's ruler guides and their snap targets
- where: apps/guide-stoat/src/steps/22-editing/Stoat.tsx:290 (StoatEditor)
- scenario: Pull a guide out of a ruler and drag the same box near that guide in each canvas with snapping on. The main canvas draws the guide and snaps to it through `mainFeatures`. The editable overview gets only `features`, so it neither displays nor snaps to the guide, even with the same scene and snapping preferences.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ruler guide preset mounted only in the main canvas
- confidence: sure

## Changing the selection during a style edit leaves its preview and commit on the old boxes
- where: apps/guide-stoat/src/steps/22-editing/StylePanel.tsx:52 (StylePanel)
- scenario: Start a fill drag for one box and change the selection to another box through the Boxes list with a second pointer. Both selections leave the same Fill row mounted. Its action captured the first box's IDs, so the panel displays the live draft for the first box under the second box's selection, and releasing still paints the first box. Changing the edit's target should end the old edit and show the newly selected box's fill.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: style edit lifetime independent of target IDs
- confidence: likely

## Shift has no constraining effect on the connection drag
- where: apps/guide-stoat/src/steps/22-editing/connect.ts:65 (connectAction.start)
- scenario: Drag from Start's connection handle across empty canvas with Shift held and move the pointer off-axis. The line follows the same unconstrained point as it would without Shift. The action declares and reads the constrain modifier, but its point snap request never selects a constraint, so `inputFlat` returns the whole plane.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing constraint on the point snap request
- confidence: sure

## A connection can finish from a box hidden or locked during the drag
- where: apps/guide-stoat/src/steps/22-editing/connect.ts:62 (connectAction.start)
- scenario: Begin a connection from Start, then hide or lock Start in the Paint order panel with a second pointer. The source lookup still accepts the box by role, so the overlay and release over Work can create a link from Start even though its handle is no longer eligible. Endpoints should obey the same visibility and lock rules at release.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source revalidation checks role alone
- confidence: likely

## A guide just outside a box can swallow a drop inside the box
- where: apps/guide-stoat/src/steps/22-editing/connect.ts:87 (connectAction.start)
- scenario: At actual size, put a vertical ruler guide four pixels to the left of Work's left edge. Drag from Start and release two pixels inside Work's left edge, halfway down its side. The guide is within the default eight-pixel snap reach and Work's center is outside center-snap reach. The action picks at the snapped point outside Work and records no link, even though the release was over the box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: guide-adjusted preview coordinates used as the sole drop hit test
- confidence: likely

## Connect mode can record an invisible connector between coincident ports
- where: apps/guide-stoat/src/steps/29-modes/connect.ts:34 (connectAction.start)
- scenario: Duplicate the starting box and nudge the duplicate back onto the original. The two sets of ports now coincide. Start at one of the dots, move away to start the drag, then release on the same dot. The source is excluded by node ID, so the other box's port at the exact same coordinates passes the drop check. This adds a zero-length path with no endpoint references, increments the connector count, and creates a history entry on commit, although no connection was drawn.
- evidence: read
- severity: low
- fix:
- size: line
- cause: release validates node identity but accepts identical endpoints
- confidence: sure

## Canceling a box drag discards the previous Redo
- where: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:67 (BoxHandle)
- scenario: Nudge a box, undo the nudge, then start a drag, move, and press Escape. Its first draft records directly into trial history and retires the nudge's redo entry. Cancel restores the box and removes the drag entry, but Redo no longer restores the earlier nudge. A canceled drag should preserve the opening history as well as the opening coordinates.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useStateWrites.ts, packages/labkit/src/trial/useWriteGestures.ts
- size: design
- cause: speculative history entry retires the redo stack
- confidence: sure

## Undo during a box drag can be overwritten by releasing the same drag
- where: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:74 (BoxHandle)
- scenario: Make one pointer move while dragging a routing box, then invoke the now-enabled lab Undo and release a little farther along the drag. Undo restores the opening position, but the still-live handle drafts from its old grip and settles the move again, replacing the redo branch. Once Undo has canceled that draft, release should leave the undone state in place.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useStateWrites.ts
- size: design
- cause: live handle remains writable after trial undo invalidates its draft
- confidence: likely

## A box jumps if the trial moves on screen during a drag
- where: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:58 (BoxHandle)
- scenario: Keep a box drag held while scrolling the pane with a second input or moving the browser layout enough to relocate the trial. At the next pointer move, the handle converts client coordinates with the trial's old screen origin. The box shifts away from the pointer by the amount the trial moved, despite reading the current camera.
- evidence: read
- severity: low
- fix:
- size: function
- cause: client-space origin captured once at press
- confidence: sure

## Files read

apps/guide-stoat/src/steps/22-editing/Stoat.tsx
apps/guide-stoat/src/steps/22-editing/StylePanel.tsx
apps/guide-stoat/src/steps/22-editing/connect.ts
apps/guide-stoat/src/steps/22-editing/menus.ts
apps/guide-stoat/src/steps/22-editing/prefs.ts
apps/guide-stoat/src/steps/22-editing/preset.ts
apps/guide-stoat/src/steps/24-paths/PathReadout.tsx
apps/guide-stoat/src/steps/24-paths/Paths.css
apps/guide-stoat/src/steps/24-paths/Paths.tsx
apps/guide-stoat/src/steps/24-paths/document.ts
apps/guide-stoat/src/steps/29-modes/HistoryPanel.tsx
apps/guide-stoat/src/steps/29-modes/ModeReadout.tsx
apps/guide-stoat/src/steps/29-modes/Modes.css
apps/guide-stoat/src/steps/29-modes/Modes.tsx
apps/guide-stoat/src/steps/29-modes/connect.ts
apps/guide-stoat/src/steps/29-modes/document.ts
apps/guide-stoat/src/steps/29-modes/modeDefs.ts
apps/guide-stoat/src/steps/29-modes/ports.ts
apps/guide-stoat/src/steps/29-modes/scope.ts
apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx
apps/guide-stoat/src/steps/33-routing-lab/RoutingLab.css

<!-- done: 9 findings, files read: 21 -->
