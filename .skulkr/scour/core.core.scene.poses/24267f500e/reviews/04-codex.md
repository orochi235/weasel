## Reusing one override entry across nodes corrupts its saved stack order
- where: packages/core/src/core/scene/plyStacks.ts:53 (claim)
- scenario: A synchronized animation shares one by-reference override object across two nodes. After explicitly releasing it from the second node, a full clear and reinstall on the first forgets its original ordering and can move it above a drag that previously won.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: claim metadata keyed by entry alone
- confidence: sure

## Removal reports retain the animation's mutable pose buffer
- where: packages/core/src/core/scene/poseRemovals.ts:73 (seeOff)
- scenario: Remove a node while an animation supplies a Rect override that it mutates in place. The removal retains the pose object returned by effectivePose. A subsequent frame that edits that buffer moves the already reported departure pose, which should remain where the node was last shown.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/poseSnapshot.ts
- size: line
- cause: borrowed pose in a removal snapshot
- confidence: sure

## A removed child can inherit a parent's later transform in the departure report
- where: packages/core/src/core/scene/poseRemovals.ts:119 (drain)
- scenario: In one batch, remove a child, move its surviving group, then remove that group. The child's saved local pose is nested under the group's later removal pose, so drawing the departure tree starts the child at the moved location instead of where it disappeared.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: merging removals captured in different parent frames
- confidence: sure

## Removing a temporary group reports its existing children in the wrong frame
- where: packages/core/src/core/scene/poseRemovals.ts:92 (seeOff)
- scenario: In one batch add a group with a translation, move an existing mark into it, then remove the group. The report correctly omits the temporary group but promotes the removed mark using its group-local pose as a root pose. A departure drawn from that report loses the group's translation.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: parent changed without converting the stored-frame pose
- confidence: sure

## Undo reports the recorded endpoint as the starting pose after a later untracked move
- where: packages/core/src/core/scene/poseWrites.ts:176 (createPoseWriteLog)
- scenario: Record a pose change from x=0 to x=10, use scene.untracked to set x=20, then undo the recorded change on the same node. The reporting wrapper uses the original payload's x=10 as from instead of the x=20 present immediately before the undo.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replay payload used as a live before snapshot
- confidence: sure

## Negative insertion indices put the preview and committed node in different sibling slots
- where: packages/core/src/core/scene/proposedNodes.ts:63 (childrenOf)
- scenario: Propose insertion with index -1 among three siblings. Preview splices before the last sibling, while Scene.add clamps the same index to the first slot.
- evidence: read
- severity: low
- fix:
- size: line
- cause: splice index normalization differs from slotIndex
- confidence: sure

## Replacing a node changes sibling order with unchanged spec order
- where: packages/core/src/core/scene/reconcileSpecs.ts:155 (reorderToSpecs)
- scenario: Start with two overlapping root marks A then B and change only A's derivePath function in the next specs. Reconciliation removes A and appends it after B, then skips ordering because both spec lists say A then B. A now paints above B although neither spec nor the live scene requested a reorder.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement loses its slot and spec equality skips restoration
- confidence: sure

## Relayering a parent can erase the live layers of its unspecced children
- where: packages/core/src/core/scene/reconcileSpecs.ts:48 (reconcileSpecs)
- scenario: A gesture adds a child on a high layer under a group supplied by specs. A subsequent spec update lowers the group's layer. Scene.setLayer also lowers the child, and reconciliation saves and restores layers only for nodes named in next. The gesture-authored child should keep its higher, still legal layer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subtree relayer preservation scoped to incoming specs
- confidence: sure

## Replacing a node discards its live edits to unchanged fields
- where: packages/core/src/core/scene/reconcileSpecs.ts:36 (reconcileSpecs)
- scenario: Drag a mark from x=0 to x=50, then supply new specs that only replace its derivePath function and still declare x=0. The replacement resets it to x=0 because live state is restored only for nodes indirectly removed. The documented spec-against-spec merge should retain the drag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacements excluded from live-state restoration
- confidence: sure

## A throwing edit-pass op leaves earlier external effects from the same pass applied
- where: packages/core/src/core/scene/recorder.ts:160 (applyCapturing)
- scenario: On the scene.applyBatch path, an edit pass returns two ops. The first updates an external model and has an inverse, and the second throws. applyCapturing never returns the first op in outer, so editPass.run cannot unwind it and the atomic kit log cannot restore that external state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rollback list lost on a partial pass failure
- confidence: sure

## Session removals report the document view's pose instead of the acting session's preview
- where: packages/core/src/core/scene/poseWrites.ts:124 (createPoseWriteLog)
- scenario: Open an editing session, show a mark at x=80 with its override table while its document pose is x=0, then remove it through that session. The shared write log reads shownNode against the root scene, so the reported departure starts at x=0. The same routing drops session-specific scroll, data and alpha from the removal.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/scene.ts
- size: design
- cause: removal capture bound to the document view
- confidence: sure

## Files read

packages/core/src/core/scene/plyStacks.ts
packages/core/src/core/scene/poseFeed.ts
packages/core/src/core/scene/poseHold.ts
packages/core/src/core/scene/poseOverrideTypes.ts
packages/core/src/core/scene/poseOverrides.ts
packages/core/src/core/scene/posePlies.ts
packages/core/src/core/scene/poseRemovals.ts
packages/core/src/core/scene/poseSnapshot.ts
packages/core/src/core/scene/poseWrites.ts
packages/core/src/core/scene/proposedNodes.ts
packages/core/src/core/scene/readOnlyGate.ts
packages/core/src/core/scene/reconcileSpecs.ts
packages/core/src/core/scene/recorder.ts

<!-- done: 10 findings, files read: 13 -->
