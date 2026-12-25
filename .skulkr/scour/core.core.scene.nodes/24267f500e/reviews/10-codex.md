## Nested picking can return a non-pickable ancestor
- where: packages/core/src/core/scene/nestedHit.ts:65 (ancestorChain)
- scenario: Put a pickable mark inside a group with pickable: false. The leaf scan accepts the mark, then a plain click returns the group. Alt-click can also step to a non-pickable intermediate group. The chain should skip those nodes while leaving their pickable descendants reachable.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: pickability checked only on the leaf
- confidence: sure

## Nested picking ignores scene layer visibility and locks
- where: packages/core/src/core/scene/nestedHit.ts:57 (gatesNow)
- scenario: Pass a scene-backed adapter and overlap a front mark on a hidden or locked layer with a reachable back mark. The front mark wins since gatesNow passes only get, so the gate sees no flagged layers. A real scene selection can then discard that pick rather than selecting the back mark.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: adapter omits layer state
- confidence: sure

## Nested picking loses inherited flags when adapter nodes omit parent
- where: packages/core/src/core/scene/nestedHit.ts:57 (gatesNow)
- scenario: An adapter stores hierarchy in getParent and returns objects with id, pose and flags from getNode. Give a group hidden: true and place its unflagged child over a reachable mark. The leaf scan accepts the child because the gate reads only node.parent, then the ancestor scan uses getParent and can return the hidden group itself.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: gate and hit traversal use different parent sources
- confidence: sure

## Nested picking hits children replaced by their group's paint
- where: packages/core/src/core/scene/nestedHit.ts:75 (hitLeaf)
- scenario: Configure isGroup and use a boolean group with consumesChildren: true, such as a difference with a cutout over a back mark. An input shape's bounds cover the cutout and the scan can select that invisible input with Alt, or select the boolean group with a plain click. The painted traversal prunes those inputs and the cutout should pass through.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: leaf scan ignores the gate for consumed descendants
- confidence: sure

## Replaying permanent peer deletions retains an entry for every removed ID
- where: packages/core/src/core/scene/nodeLineage.ts:99 (createPeerTakes)
- scenario: A long-lived peer receives additions and deletions of distinct marks through scene.replay. Each removal leaves a string key and WeakRef in taken until a matching restore or history clear, even when the mark is collected and the sending peer can no longer undo the removal. A receiver that records nothing still accumulates one entry per permanently deleted ID.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: weak values in an unbounded strong-key map
- confidence: sure

## Saving with a reused ID vacant merges two nodes' undo identities
- where: packages/core/src/core/scene/nodeLineage.ts:127 (adoption)
- scenario: Record an add of A, replace it with B under the same ID in an untracked edit, then record a removal of B. Save while the ID is vacant. OpMemory omits both alternate identities because no live node occupies the ID, and adoption uses one placeholder for both. After reopening, undoing B's removal restores B and links it to that placeholder. Undoing A's add then deletes B, although A's undo is stale and should leave B in place.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/opMemory.ts
- size: design
- cause: vacant IDs serialize without distinct historical identities
- confidence: sure

## Layout reports a move when a later turn puts the node back
- where: packages/core/src/core/scene/layoutPass.ts:201 (runLayoutPass write)
- scenario: In one batch, queue an outer row before its inner auto-sizing container. With the inner container initially 60 units wide, the first outer turn puts its following sibling at x=60. The inner fit shrinks to 40, requeues the outer row, and the next turn puts the sibling back at its original x=40. The final output still contains the sibling, so arrival settlement and onReflow report a pose write with identical endpoints.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: final writes are compared only with the previous turn
- confidence: sure

## Files read

packages/core/src/core/scene/layoutPass.ts
packages/core/src/core/scene/layoutTypes.ts
packages/core/src/core/scene/layoutWriters.ts
packages/core/src/core/scene/lockGuard.ts
packages/core/src/core/scene/minSize.ts
packages/core/src/core/scene/nestedHit.ts
packages/core/src/core/scene/nodeAsShown.ts
packages/core/src/core/scene/nodeFlags.ts
packages/core/src/core/scene/nodeFnFields.ts
packages/core/src/core/scene/nodeFnTypes.ts
packages/core/src/core/scene/nodeGates.ts
packages/core/src/core/scene/nodeLineage.ts
packages/core/src/core/scene/nodeLod.ts
packages/core/src/core/scene/nodeMemo.ts
packages/core/src/core/scene/nodeStore.ts
<!-- done: 7 findings, files read: 15 -->
