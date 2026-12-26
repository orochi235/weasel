## Shift does not constrain a connection drag
- where: apps/guide-stoat/src/steps/30-kit/connect.ts:69 (connectAction.start)
- scenario: Hold Shift while dragging a connection handle diagonally across blank paper. The preview still follows arbitrary angles. The action advertises Shift as Constrain and forwards the modifier, but the snap session leaves the pointer unconstrained when the request supplies no constrain mode.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing snap constraint
- confidence: sure

## The command palette offers a connection command that does nothing
- where: apps/guide-stoat/src/steps/30-kit/connect.ts:102 (grabHandleAction)
- scenario: Open Commands and search for “Grab connection handle.” The registered immediate action is eligible for a palette row, and running it calls the empty handler. The handler exists to consume a click on the connection affordance and should be available only as a gesture binding.
- evidence: read
- severity: low
- fix:
- size: line
- cause: gesture-only handler exposed as a command
- confidence: sure

## An in-flight connection can attach to a replacement box
- where: apps/guide-stoat/src/steps/30-kit/connect.ts:88 (connectAction.start)
- scenario: Choose an Open file and start connecting a box while the file read is pending. If the file loads before release and contains a different box with the same ID, dropping on a box in the loaded document creates a link from that replacement. The drag should end without a link when the original source leaves the scene.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: captured ID without an incarnation check
- confidence: sure

## A connection preview stays at the source's old center when the source moves
- where: apps/guide-stoat/src/steps/30-kit/connect.ts:82 (connectAction.start)
- scenario: Begin a connection from a box, then move the source during the drag using a second input on the other canvas, which shares the scene. The preview keeps its first endpoint at the old center. The committed link derives its endpoints from the new poses, so the preview endpoint and the resulting link disagree.
- evidence: read
- severity: low
- fix:
- size: function
- cause: world center captured only at gesture start
- confidence: likely

## A ruler guide can make a connection released over a box disappear
- where: apps/guide-stoat/src/steps/30-kit/connect.ts:87 (connectAction.start)
- scenario: Place a vertical guide just outside the edge of a target box. Drag a connection and release just inside that edge, within snap reach of the guide and away from the box center. The guide pulls the endpoint out of the box. The release only picks at the snapped endpoint, so no link is created even though the pointer was over the intended box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release only picks at the snapped endpoint
- confidence: sure

## Dropping a connection on its source can link a covered box
- where: apps/guide-stoat/src/steps/30-kit/connect.ts:59 (connectAction.start)
- scenario: Overlap two boxes with the source on top. Hold Ctrl to suspend snapping and drag its connection handle back onto the overlapping part of the source. The picker skips the source and links to the covered box. Releasing on the source should create no link.
- evidence: read
- severity: low
- fix:
- size: function
- cause: source excluded before resolving the topmost box
- confidence: sure

## Files read

apps/guide-stoat/src/steps/30-kit/Stoat.tsx
apps/guide-stoat/src/steps/30-kit/StoatMenuBar.tsx
apps/guide-stoat/src/steps/30-kit/connect.ts

<!-- done: 6 findings, files read: 3 -->
