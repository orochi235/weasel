## A second session cannot resume a journal opened by the first
- where: packages/core/src/core/scene/editingSession.ts:113 (actingHistory)
- scenario: Open and suspend a journal through session A, then pass that handle to session B's history.resumeJournal on the same document. B forwards A's wrapper to the engine, which looks up the original journal by identity and rejects it. The shared history should accept the suspended journal through either session.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: journal unwrapping map is private to each session
- confidence: sure

## Strict history restore accepts a layout change whose registered strategy is unavailable
- where: packages/core/src/core/scene/kitOps.ts:294 (placeLayout)
- scenario: Save a group and its history after clearing a layout registered as "row". Load the paired scene with a registry that no longer has "row", which is possible because the group currently has no layout. Strict restore accepts the history. Undoing the clear then warns and leaves the group without a layout, moving the history index as though the inverse ran. The unresolved strategy should be reported by strict restoration.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/opTable.ts
- size: design
- cause: layout registry keys are resolved only when applying the op
- confidence: sure

## A replayed move can create a parent cycle
- where: packages/core/src/core/scene/kitOps.ts:74 (movesNode)
- scenario: With groups A and B initially at root, one peer moves A under B while the receiver has already moved B under A. Replay the first peer's recorded move. Both IDs exist, so relocation detaches A from root and attaches it under B, closing a cycle. The incoming move should be refused atomically.
- evidence: read
- severity: high
- fix:
- size: function
- cause: replay relocation checks parent existence without checking ancestry
- confidence: sure

## Replaying a node add can put the node on a missing layer or below its parent
- where: packages/core/src/core/scene/kitOps.ts:199 (registerAdd)
- scenario: A sender adds a child on layer Ink under a group on layer Base. Replay that recorded add on a receiver where Ink has been deleted, or where the group has been moved above Ink. The add inserts the node despite an invalid layer placement, whereas scene.add refuses both cases and replay should reject the divergent edit.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/treeChecks.ts
- size: function
- cause: add replay bypasses layer existence and floor checks
- confidence: sure

## Replaying a layer change can put a child below its parent
- where: packages/core/src/core/scene/kitOps.ts:88 (registerSetLayer)
- scenario: A sender lowers a standalone mark from Upper to Lower. Before replaying that change, the receiver parents the mark under a group on Upper. Replay verifies that Lower exists and moves the mark there, violating the layer floor. The receiver should reject the incompatible layer change before writing it.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/treeChecks.ts
- size: function
- cause: layer replay checks the destination layer without checking the tree
- confidence: sure

## Replaying a removal can strand children added by another peer
- where: packages/core/src/core/scene/kitOps.ts:250 (registerRemove)
- scenario: A sender removes an empty group. On the receiver a child has been added under that group. Replaying the sender's removal detaches the group and deletes only the snapshot's IDs, leaving the child's parent pointing at a deleted node. The incompatible removal should be rejected before any node is detached.
- evidence: read
- severity: high
- fix: packages/core/src/core/scene/treeChecks.ts
- size: function
- cause: remove replay trusts the sender's removal closure
- confidence: sure

## Replaying a user-layer removal can delete a system layer
- where: packages/core/src/core/scene/layerOps.ts:69 (registerLayerOps)
- scenario: A sender removes its empty user layer "guides". Replay the recorded removal on a receiver configured with a system layer of the same ID. The shared takeLayer helper checks only the ID and whether nodes occupy it, so it deletes the receiver's declared layer. The replay should refuse the incompatible layer kind.
- evidence: read
- severity: low
- fix:
- size: function
- cause: layer removal does not verify the live record's kind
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

<!-- done: 7 findings, files read: 17 -->
