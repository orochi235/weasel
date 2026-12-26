## Resizing Start leaves its label off center
- where: apps/guide-stoat/src/steps/22-editing/Stoat.tsx:92 (label)
- scenario: Select Start and drag its right resize handle outward. Its label is painted in its own 120-by-80 child pose, so its text stays at the old horizontal center instead of centering in the wider box. The resize action writes the selected box, and rect frame composition preserves the child's width.
- evidence: read
- severity: medium
- size: design
- cause: label bounds captured at creation
- confidence: sure

## A connection can snap to a box that the drop cannot reach
- where: apps/guide-stoat/src/steps/22-editing/connect.ts:65 (connectAction)
- scenario: Enter the opening group, select Work, and drag its connection handle near Start's center. The center snap source enumerates the entire scene and offers Start, but the drop uses nodeAtPoint, whose canvas pick filters out nodes outside the entered group. The line visibly snaps onto Start and then disappears without a link. Snap candidates should obey the same scope as the drop.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/19-snapping/centers.ts
- size: function
- cause: snap targets and drop targets use different scope gates
- confidence: sure

## A connection can snap to a covered center and link the covering box
- where: apps/guide-stoat/src/steps/22-editing/connect.ts:65 (connectAction)
- scenario: Draw a box over Work's center with the new box's own center outside snap reach. Drag from Start's handle near Work's center. BOX_CENTERS still offers Work, but boxAt at the snapped point returns the covering box, and the committed line jumps to that box's center. A center should only pull the pointer when that same box would receive the drop.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/19-snapping/centers.ts
- size: function
- cause: center candidates ignore the topmost eligible box
- confidence: sure

## A connection can commit from a source locked during the drag
- where: apps/guide-stoat/src/steps/22-editing/connect.ts:62 (connectAction)
- scenario: Start a connection from Work, then lock Work using its Paint order control with another input before dropping on Done. The source lookup only checks the role and pose, so release still adds a link from the now-locked source. The same sequence works with Hide. The drag should stop accepting a source once it is hidden or locked.
- evidence: read
- severity: low
- size: function
- cause: source revalidation checks existence and role only
- confidence: likely

## Coincident ports can create an invisible connector and a history entry
- where: apps/guide-stoat/src/steps/29-modes/connect.ts:33 (connectAction)
- scenario: Move the ellipse until its left port coincides with the rectangle's right port. In Connect mode, drag from the shared point, move away, and release at the shared point. The release excludes the source node but accepts the other node's identical coordinate, so it creates an M/L path with zero length. The butt-capped stroke draws nothing, but the connector count increases, and committing records the empty connection. An attempt with no segment should leave the count and history alone.
- evidence: read
- severity: low
- size: line
- cause: different node ids accepted at the same endpoint
- confidence: sure

## Releasing a routing box after Undo reapplies the undone drag
- where: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:81 (BoxHandle)
- scenario: Drag a box and hold the pointer still. Invoke the trial's Undo with another input, then release the drag at the same location. The trial's draft is undone, but the handle still holds its last drafted rectangle. The release writes that rectangle back through setState and creates a fresh undo step even though there was no movement after Undo. The completed Undo should survive the release.
- evidence: read
- severity: medium
- size: function
- cause: stale drag settlement writes after history changes
- confidence: sure

## Canceling a routing drag can put the canceled movement into Undo history
- where: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:81 (BoxHandle)
- scenario: Hold a routing box after moving it, change a trial setting with another input, and press Escape to cancel the box drag. The config write ends the state draft's history run. The cancel then restores the original coordinate with a new setState step, so Undo resurrects the canceled box movement while the changed setting stays in place. Cancel should discard the move while retaining the independent config edit.
- evidence: read
- severity: medium
- size: design
- cause: cancellation relies on the draft remaining the most recent trial write
- confidence: sure

## Shift never constrains the connection preview
- where: apps/guide-stoat/src/steps/22-editing/connect.ts:65 (connectAction)
- scenario: Hold Shift and drag a connection handle in open space at an angle between the axes and diagonals. The action passes the modifier to snap.at, but its point-session request never specifies a constraint. The snap input subspace therefore stays the full plane, so the preview follows the same angle as it does without Shift, contrary to the action's stated behavior.
- evidence: read
- severity: low
- size: function
- cause: snap request omits the constraint policy
- confidence: sure

## Opening Stoat in a narrow frame can fit the page to the pre-stack width
- where: apps/guide-stoat/src/steps/22-editing/Stoat.tsx:189 (StoatEditor)
- scenario: Open the step in a narrow frame with a wide sidebar preference saved. Before useSideFit measures the body, it renders the two columns beside each other and permits the full saved sidebar width. The opening fit runs once for the canvas element. When measurement stacks the panels and widens the canvas, that same element keeps the first view. The initial page can stay tiny or at the default view until Fit page is pressed. The opening fit should wait for the settled layout.
- evidence: read
- severity: low
- size: function
- cause: one-shot opening fit runs before sidebar measurement
- confidence: likely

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
