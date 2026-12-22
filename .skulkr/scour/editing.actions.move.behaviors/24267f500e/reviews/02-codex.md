## A zero clamped delta suppresses accepted layout drops
- where: packages/editing/src/actions/move/behaviors/layoutDrop.ts:66 (layoutDrop.onEnd)
- scenario: Clamp a tile's translation to zero while its center is already inside a layout container, then drag the pointer to a different slot in that layout. The center still qualifies the container and the pointer probes the new slot. The pass can preview siblings making room, but release skips commitDrop because the clamped translation is zero.
- evidence: read
- severity: medium
- size: line
- cause: translation guard precedes explicit placement
- confidence: sure

## A zero clamped delta skips an eligible pasteboard-to-page drop
- where: packages/editing/src/actions/move/behaviors/pageDrop.ts:44 (pageDrop.onEnd)
- scenario: With pasteboard enabled, drag a top-level node that already overlaps a page toward that page, with clampMove holding its pose fixed. Both the pointer and the node's box meet pageDrops' landing rule, but release skips pageDrops because the translation is zero and leaves the node at the top level.
- evidence: read
- severity: low
- size: function
- cause: translation guard precedes page resolution
- confidence: sure

## A zero clamped delta suppresses pointer-driven reparenting
- where: packages/editing/src/actions/move/behaviors/reparentOnDrop.ts:35 (reparentOnDrop.onEnd)
- scenario: Bind clampMove to keep a node's position fixed while dragging and enable reparentOnDrop. Drag the pointer into an eligible overlapping container. Only the pointer has to move to change the parent, but release exits before resolving the container because the constrained translation is zero.
- evidence: read
- severity: low
- size: line
- cause: translation guard precedes pointer hit-test
- confidence: sure

## A later snap behavior can commit an earlier behavior's target before its own dwell elapses
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:169 (released)
- scenario: Compose two snap behaviors for overlapping drop zones. Put the dwell-based one first and an instant one second. Hover over both and release before the first timer expires. The first behavior reads the second behavior's shared snap, claims the commit with its own slot resolver and labels, and prevents the instant behavior from committing its placement for the rest of the selection.
- evidence: read
- severity: medium
- size: function
- cause: shared snap fallback loses behavior ownership
- confidence: sure

## A snapped envelope with its own slot leaves its children in the old coordinate system
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:197 (plantOps)
- scenario: Drag an envelope group with a rectangle child into a container scaled by two. The envelope receives a slot and its own pose is converted to the destination frame. Its child shares that frame, but receives only the generic landedDescendantOps translation computed from the envelope's local bounds. The child scales and lands away from its preview. The unslotted branch already walks shared-frame descendants and converts them into the destination frame.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/landedDescendants.ts
- size: function
- cause: slotted branch skips shared-frame descendant conversion
- confidence: sure

## The clone preview ignores individual snap slots for secondary roots
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:145 (snapToContainer clone behavior)
- scenario: Alt-drag two selected tiles into a container that returns a distinct slot for each, spaced farther apart than their starting positions. The clone behavior supplies a common delta and a poses map, but startCloneBehaviors.shape reads only transform and snap. The second ghost keeps its original offset, then jumps to its individual slot on release.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/clone/behaviors.ts, packages/editing/src/actions/clone/action.ts
- size: design
- cause: clone preview contract drops per-root poses
- confidence: sure

## An oversized selection can jump when the drag starts
- where: packages/editing/src/actions/move/behaviors/clampMove.ts:15 (clampAxis)
- scenario: Clamp a node 120 units wide in a 100-unit rect. Start with the node centered so its left edge is 10 units left of the rect, then drag vertically. The horizontal clamp replaces the zero horizontal delta with +10 and jumps the node right. The documented oversized-span rule holds that axis at its starting position.
- evidence: read
- severity: low
- size: line
- cause: oversized spans use the ordinary edge clamp
- confidence: sure

## Clamping a mixed-layer selection treats different layer coordinates as one space
- where: packages/editing/src/actions/move/behaviors/clampMove.ts:55 (clampMove)
- scenario: Select one node on the edited layer and another on a parallax layer with a different view scale. The move action maps its edited-plane delta into each node's layer before moving it. The clamp combines both start boxes in their respective layer coordinates and applies the same proposed delta to both. A node can visibly cross the clamp edge or stop short of it even though its drawn box would still fit.
- evidence: read
- severity: medium
- size: function
- cause: start boxes lack conversion into the edited plane
- confidence: sure

## Snap-back deletion measures the translated pose even when a behavior previews the node elsewhere
- where: packages/editing/src/actions/move/behaviors/snapBackOrDelete.ts:71 (snapBackOrDelete.onEnd)
- scenario: Bind a behavior that supplies a poses override to pin the node within 5 units of its start, followed by snapBackOrDelete with radius 10 and delete enabled. Drag 30 units while the node stays pinned. Move's end processing fills current from the group translation, so this behavior deletes the node even though its shown position is inside the radius.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/commit/index.ts
- size: function
- cause: release distance uses translation-only current poses
- confidence: sure

## A throwing move start leaves its provisional press selection applied
- where: packages/editing/src/actions/move/action.ts:49 (moveAction.start)
- scenario: A tool binds move on unselected bodies and provides an onStart behavior that throws while initializing. Press a different node and start a drag. selectPressedBody changes selection before beginMove calls the behavior. The throw bypasses restore, and no move handle exists to close the gesture. The failed start should restore the selection it held before the press.
- evidence: read
- severity: low
- size: function
- cause: provisional selection rollback handles only null starts
- confidence: sure

## Files read

packages/editing/src/actions/move/action.ts
packages/editing/src/actions/move/behaviors/clampMove.ts
packages/editing/src/actions/move/behaviors/index.ts
packages/editing/src/actions/move/behaviors/layoutDrop.ts
packages/editing/src/actions/move/behaviors/pageDrop.ts
packages/editing/src/actions/move/behaviors/reparentOnDrop.ts
packages/editing/src/actions/move/behaviors/snapBackOrDelete.ts
packages/editing/src/actions/move/behaviors/snapToContainer.ts

<!-- done: 10 findings, files read: 8 -->
