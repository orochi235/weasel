## Shift does not constrain the connection drag
- where: apps/guide-stoat/src/steps/22-editing/connect.ts:69 (connectAction)
- scenario: Drag from Start's connection handle in an oblique direction and hold Shift → the action passes the modifier to the point snap session but supplies no constraint, so the line does not angle-step as the action advertises.
- evidence: read
- severity: low
- fix:
- size: line
- cause: point snap session omits its angular constraint
- confidence: sure

## The connection preview can point at a different endpoint from the saved link
- where: apps/guide-stoat/src/steps/22-editing/connect.ts:78 (connectAction)
- scenario: Hold Ctrl to suspend snapping and release inside a target box near one edge → the overlay ends at the pointer, but the committed link runs to the box center. The preview should show the center endpoint for a drop that will connect.
- evidence: read
- severity: low
- fix:
- size: function
- cause: preview uses the pointer while commit resolves the box center
- confidence: sure

## Path readout says Closed while a later selected path has its anchors open
- where: apps/guide-stoat/src/steps/24-paths/PathReadout.tsx:24 (PathReadout)
- scenario: Double-click the opening connector to edit its anchors, then use Cmd/Ctrl+A → selection is replaced with the scene's paint order, starting with the rectangle. The connector remains selected and its anchors remain open, but the readout switches to the rectangle and reports Closed. The readout should identify the open connector while it remains selected.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the readout always uses the first selected node
- confidence: sure

## Releasing a box drag reapplies the move after Undo
- where: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:74 (BoxHandle)
- scenario: Move the first box while holding the pointer down, use the lab's Undo shortcut, then release at the moved position → Undo restores the original box position, but the still-live drag drafts the release position again and records the move anew. Undo should settle the live drag so releasing it cannot overwrite the restored state.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: active control drags hold no history validity check
- confidence: sure

## Box drag uses a stale screen origin after the trial moves
- where: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:58 (BoxHandle)
- scenario: Drag a box while scrolling a short lab frame or its containing guide page, then continue moving or release → the viewport-relative pointer is converted using the canvas origin from before scrolling, so the box is offset from the pointer by the scroll distance. The conversion should use the current screen origin.
- evidence: read
- severity: low
- fix:
- size: function
- cause: client-coordinate origin captured only at press
- confidence: sure

## Connect mode records an invisible connector between coincident ports
- where: apps/guide-stoat/src/steps/29-modes/connect.ts:33 (connectAction)
- scenario: In Normal mode, move the ellipse so its left port coincides with the rectangle's right port. Enter Connect, drag from the shared dot, then return and release on it → the source is excluded by node ID, so the coincident port on the other shape is accepted and a zero-length stroke increments the connector count. The action should leave the scene and journal alone when the two endpoints coincide.
- evidence: read
- severity: low
- fix:
- size: line
- cause: distinct endpoint nodes are accepted without checking endpoint coordinates
- confidence: sure

## Canceling a box drag discards the existing redo step
- where: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:67 (BoxHandle)
- scenario: Nudge a box, undo the nudge, then start moving either box and cancel the drag → the draft records a snapshot and clears the original redo. Cancel restores the positions and removes the draft entry, but the nudge can no longer be redone. Canceling should preserve the pre-drag history.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useStateWrites.ts, packages/labkit/src/trial/useWriteGestures.ts
- size: design
- cause: the draft records directly into the undo stack before the drag is committed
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

<!-- done: 7 findings, files read: 21 -->
