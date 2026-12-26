## Stoat's connection preview can show a different endpoint from the committed link
- where: apps/guide-stoat/src/steps/22-editing/connect.ts:78 (connectAction)
- scenario: Drag Start's connection handle to the inside edge of Work while holding Ctrl to suspend snapping. The preview ends at the pointer by Work's edge, but releasing draws the line to Work's center. The preview should show the endpoint the action will commit for that drop.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/22-editing/connect.ts
- size: function
- cause: preview uses the pointer while commit resolves the destination center
- confidence: sure

## Connect mode records an invisible connector between coincident ports
- where: apps/guide-stoat/src/steps/29-modes/connect.ts:33 (connectAction)
- scenario: In Normal mode, move the ellipse until its left port coincides with the rectangle's right port. Enter Connect mode, press the shared port, drag away, and release at the same shared point. The start picks one shape and the end lookup excludes it, so the other shape qualifies and the action adds a zero-length path. The connector count and history advance even though no line is drawn. The action should decline a connection with coincident endpoints.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/29-modes/connect.ts
- size: line
- cause: destination validation compares node identity only
- confidence: sure

## An intervening settings edit splits a routing box drag into multiple undo steps
- where: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:67 (BoxHandle)
- scenario: Move a box with one finger, toggle a route setting with a second finger, then move and release the first. The settings write replaces labkit's last-write gesture, so the next draft starts a second box-move entry. Undoing that entry lands at the half-drag position. If the drag is canceled instead, the restoring write also records a state entry when it cannot settle the previous draft. A drag's position changes should stay one undo step, and cancel should leave only the independent settings edit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx, packages/labkit/src/trial/useStateWrites.ts
- size: design
- cause: the drag's lifetime is tied to the trial's last history write
- confidence: sure

## The path readout can say Closed while another selected path has its anchors open
- where: apps/guide-stoat/src/steps/24-paths/PathReadout.tsx:24 (PathReadout)
- scenario: Open the ellipse for anchor editing, click empty space to deselect, then marquee-select both opening shapes so Start is first. The host keeps the ellipse as its target through deselection, and the canvas reopens its anchors when the ellipse is selected again. The readout uses Start and reports Closed even though the ellipse's anchors are visible. It should report and read the open selected path in this state.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/24-paths/PathReadout.tsx
- size: function
- cause: readout always chooses the first selected id
- confidence: likely

## Connect mode draws and accepts ports on hidden shapes
- where: apps/guide-stoat/src/steps/29-modes/ports.ts:30 (shapesOf)
- scenario: A caller adapting the guide's scene hides the ellipse with the scene's visibility flag, then enters Connect mode. Render order still contains the hidden ellipse, so the decoration draws four ports where the ellipse used to be and the connect action accepts them. Hidden shapes, including descendants of a hidden group, should supply neither drawn nor hittable ports.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/29-modes/ports.ts
- size: function
- cause: render order is used without the scene's visibility gates
- confidence: sure

## Routing box drags move the wrong distance in a scaled lab embed
- where: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:58 (BoxHandle)
- scenario: Embed the routing instrument in a lab under CSS scale(2), a layout labkit's CanvasStack supports. At camera zoom 1, move the pointer 20 client pixels horizontally. The handler feeds that delta straight into the camera conversion and moves the box 20 world units, which displays as 40 client pixels. The box should move 10 world units and stay under the pointer.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx
- size: function
- cause: client coordinates are passed as unscaled canvas coordinates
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

<!-- done: 6 findings, files read: 21 -->
