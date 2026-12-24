## A suspended journal cannot be resumed through another session over the same document
- where: packages/core/src/core/scene/editingSession.ts:112 (actingHistory)
- scenario: Open and suspend a journal through session A. Session B over the same document can resume the journal returned by its own openJournals(), but passing the handle returned to A throws even though both handles address the same suspended journal in the shared history.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrapper identity is unwrapped only by the originating session
- confidence: sure

## Persisted layout edits turn unregistered strategies into layout removal
- where: packages/core/src/core/scene/fieldEdits.ts:125 (setLayout)
- scenario: Give a container an inline layout strategy with setLayout, then clear it, save the current scene and history, and restore them. Strict history restore accepts the clearing entry, but undo treats the missing fromKey as no layout and leaves the container without its previous strategy. The serialized edit needs to preserve the distinction or report that its strategy cannot be rebuilt.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/kitOps.ts
- size: design
- cause: absent registry key encodes both an unregistered strategy and no strategy
- confidence: sure

## Switching a container to child-derived bounds shifts its existing children
- where: packages/core/src/core/scene/fieldEdits.ts:100 (setDependsOn)
- scenario: In a rigid scene, place a container with a derivePose callback at x=100 and a child at local x=10. Enable child-derived bounds with setDependsOn(group, 'children'). The child now renders at x=10 because the container stops defining a frame while its stored child pose stays local to the former frame. Retargeting the bounds should preserve the children in world space, or refuse the frame-changing edit.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/kitOps.ts
- size: design
- cause: dependency retargeting changes frame ownership without migrating stored poses
- confidence: sure

## Normal history eviction leaves restored node IDs reserved
- where: packages/core/src/core/scene/historyFacade.ts:218 (namesNode)
- scenario: Restore a history whose redo stack contains an addition for an absent node. Make a different edit with branching disabled, discarding that redo. If a custom generator next offers the discarded node's ID, freshIds skips it even though nothing can bring the old node back. A generator dedicated to reusing that available ID eventually throws. Automatic history-limit eviction has the same bookkeeping gap.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reservations refreshed only by explicit stack-maintenance methods
- confidence: sure

## Replaying a peer move can create a parent cycle
- where: packages/core/src/core/scene/kitOps.ts:71 (movesNode)
- scenario: With two root groups A and B, one peer moves A under B while the other moves B under A. Replaying the first peer's recorded move on the second passes the destination existence check and links both groups into a cycle. Replay should reject the divergent move atomically.
- evidence: read
- severity: high
- fix:
- size: function
- cause: fresh replay checks destination existence without checking ancestry
- confidence: sure

## Replaying a peer relayer can place a child below its parent
- where: packages/core/src/core/scene/kitOps.ts:90 (registerSetLayer)
- scenario: A parent is on a low layer and its child is on a high layer. One peer relayers the child to the low layer while another raises the subtree to the high layer. Replaying the child's edit on the latter peer succeeds and breaks the layer floor. The incompatible replay should throw and leave the subtree intact.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: op validates layer existence but omits the tree's layer-order check
- confidence: sure

## Replaying a peer add can create a node on a missing layer
- where: packages/core/src/core/scene/kitOps.ts:195 (registerAdd)
- scenario: One peer adds a root node on an empty user layer while another removes the layer. Replaying the add on the second peer inserts a node tagged with a layer that no longer exists. The replay should reject the missing layer before inserting the node.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the recorded addition checks the parent and ID but never checks its layer
- confidence: sure

## Replaying a peer rename can mutate a system layer
- where: packages/core/src/core/scene/layerOps.ts:74 (registerLayerOps)
- scenario: Replay a rename of user layer 'notes' into a scene configured with 'notes' as a system layer. The op writes name on the system record even though scene.renameLayer would reject it. The replay should report the incompatible layer kind.
- evidence: read
- severity: low
- fix:
- size: function
- cause: an unchecked user-layer cast replaces the layer-kind check
- confidence: sure

## History maintenance can release IDs that live undo entries can still restore
- where: packages/core/src/core/scene/historyFacade.ts:94 (stillNamed)
- scenario: Restore a history whose undo head removed a node. Record an unnamed external op, then prune an older entry while leaving the removal and the unnamed entry live. The serialize() call used to check reservations omits the removal because it sits behind an unnamed op. A restarted generator can now reuse the removed node's ID. Undoing the unnamed op and then the removal skips restoration because the replacement occupies that ID.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: persistence filtering is used to infer reachability in the live stacks
- confidence: sure

## Replaying a peer removal can strand newly added children
- where: packages/core/src/core/scene/kitOps.ts:250 (registerRemove)
- scenario: One peer removes an empty group while another adds a child to it. Replaying the removal on the second peer detaches and deletes the group from the recorded snapshot but leaves the child pointing at its missing parent. The child becomes unreachable in the tree, and an edit such as setPose attempts to require its missing parent. Replay should refuse the mismatched subtree.
- evidence: read
- severity: high
- fix:
- size: function
- cause: removal trusts the recorded closure without checking the current subtree
- confidence: sure

## Files read

packages/core/src/core/scene/editingSession.ts
packages/core/src/core/scene/effectivePose.ts
packages/core/src/core/scene/fieldEdits.ts
packages/core/src/core/scene/fontReads.ts
packages/core/src/core/scene/frameFixture.ts
packages/core/src/core/scene/historyFacade.ts
packages/core/src/core/scene/historyForm.ts
packages/core/src/core/scene/historyIds.ts
packages/core/src/core/scene/index.ts
packages/core/src/core/scene/inheritedPaint.ts
packages/core/src/core/scene/insertLayer.ts
packages/core/src/core/scene/keptWorldPoses.ts
packages/core/src/core/scene/kitOps.ts
packages/core/src/core/scene/kitRegistry.ts
packages/core/src/core/scene/layerOps.ts
packages/core/src/core/scene/layerStack.ts
packages/core/src/core/scene/layerTypes.ts

<!-- done: 10 findings, files read: 17 -->
