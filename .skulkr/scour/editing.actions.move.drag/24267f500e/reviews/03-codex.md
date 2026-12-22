## Cross-layer drop displaces children carried by a moving frame
- where: packages/editing/src/actions/move/commit/reparent.ts:120 (landedCascadeOps)
- scenario: Drag a frame with a child on a higher layer onto a container on a third layer, with different plane maps for the original frame and child layers. The frame is converted from its original plane and setLayer collapses the whole subtree onto the destination layer. The carried child's local pose is kept, so its displayed position is converted as if it had originally been drawn in the frame's layer. It should retain the position shown in the child's own original plane.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: subtree relayer assumes a single source plane
- confidence: likely

## Partial reparent asks permission for roots that already have a destination
- where: packages/editing/src/actions/move/commit/reparent.ts:49 (resolveDrop)
- scenario: Select a child whose source layout snaps it back on release and a free mark. Release over a non-layout group whose canDropInto admits one mark but refuses two. layoutReleaseOps claims the child before calling plainRootOps for the free mark. resolveDrop still asks the group's policy about both roots via the session's press-time verdict closure, so the free mark cannot enter the group even though it is the only one being dropped there.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/session.ts, packages/editing/src/actions/move/commit/layoutRelease.ts
- size: function
- cause: verdict uses the full selection during a partial drop
- confidence: sure

## Unframed descendants on other layers use the edited plane's raw delta
- where: packages/editing/src/actions/move/delta.ts:106 (planeDelta)
- scenario: Drag a non-framing envelope on the edited layer with an unselected child on a zoomed higher layer. capturePlaneRefs only visits selected move IDs, so the child's layer has no entry. A 20-unit drag on a plane at 2× scale needs a 10-unit translation in that child's plane. It instead receives 20 units, so the preview and translate commit pull it away from the envelope.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/capture.ts
- size: function
- cause: plane references omit independently translated descendants
- confidence: sure

## Layout probes and reparent commits can start from a different pose than the preview
- where: packages/editing/src/actions/move/delta.ts:137 (draggedWorldPose)
- scenario: While dragging a mark from x=0, a remote document update sets it to x=100. At dx=20 draggedStoredPose still previews x=20 from the press snapshot, while draggedWorldPose composes the updated pose and returns x=120. A layout box around x=120 can claim the drop, or a plain reparent can commit there, though the dragged mark is shown around x=20.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/layout/dragged.ts
- size: function
- cause: world drag reads live stored poses while preview uses captured poses
- confidence: sure

## Envelope descendants jump when a layout drop changes their storage frame
- where: packages/editing/src/actions/move/landedDescendants.ts:55 (landedDescendantOps)
- scenario: Drop a non-framing envelope from the scene root into a layout frame rotated 90 degrees. The layout supplies a placement that keeps the envelope upright. A member originally 5 units to the envelope's right should remain to its right. The descendant pass computes a shift from the old world position to the new local position and applies it to the member's old world pose. After the reparent, the destination interprets that pose as local, so the member's offset and orientation rotate with the destination while the envelope stays upright.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/commit/layoutDrop.ts
- size: design
- cause: descendant adjustment treats a cross-frame change as a single-frame translation
- confidence: likely

## Files read

packages/editing/src/actions/move/commit/rebase.ts
packages/editing/src/actions/move/commit/reparent.ts
packages/editing/src/actions/move/delta.ts
packages/editing/src/actions/move/dragSnap.ts
packages/editing/src/actions/move/frame.ts
packages/editing/src/actions/move/gestureAdapter.ts
packages/editing/src/actions/move/index.ts
packages/editing/src/actions/move/landedDescendants.ts
packages/editing/src/actions/move/landing.ts
packages/editing/src/actions/move/layout/container.ts
packages/editing/src/actions/move/layout/dragged.ts

<!-- done: 5 findings, files read: 11 -->
