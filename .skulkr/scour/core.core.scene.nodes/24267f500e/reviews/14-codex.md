## Layout resize moves omitted envelope bodies
- where: packages/core/src/core/scene/layoutPass.ts:187 (heldOmitted)
- scenario: A strategy grows or shifts a framed container and omits a child whose pose is derived from its children. The pass rebases the child's descendants to hold their world positions but skips the envelope's own stored pose. If its derivation falls back to that pose, as it does with no children or no derived bounds, its painted body moves with the resized container instead of staying put.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: omitted-node traversal excludes the envelope itself
- confidence: sure

## Nested picking offsets children by their envelope's pose
- where: packages/core/src/core/scene/nestedHit.ts:85 (createNestedHitTester)
- scenario: Adapt a scene with rigid or translation composition using its nodes, stored poses, and parent links. An envelope at x=100 has a child at x=120 stored in the frame above the envelope. The tester composes the envelope as a frame and tests the child at x=220. Alt-click on the painted child misses, and clicking the offset box can select it.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: pose lookup lacks the scene's frame predicate
- confidence: sure

## Replaying an unregistered envelope loses its children's coordinate frame
- where: packages/core/src/core/scene/nodeFnFields.ts:154 (restoreFn)
- scenario: Record the removal of a container with a live, unregistered derivePose and dependsOn set to 'children', save the history to JSON, reopen it, and undo the removal. Its children come back with the original local poses stored in the frame above the container. The null-key branch drops derivePose entirely, so the restored container becomes a frame and its children are offset by its stored pose. The missing-key branch already preserves the envelope with a stand-in when the function had a registry name.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: null function keys discard envelope semantics
- confidence: sure

## Peer replay loses the original node's lineage after an id is reused
- where: packages/core/src/core/scene/nodeLineage.ts:107 (createPeerTakes)
- scenario: Two scenes hold node A and the receiving scene has its add in local history. Replay the peer removing A, adding B under the same id, and removing B. Then replay the peer undoing those three edits. Removing B overwrites the entry for A, and restoring B consumes it. Restoring A therefore does not link the new A object to the original. Undoing the receiver's local add skips A as a replacement, even though the peer restored the same logical node.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: one outstanding peer removal per id
- confidence: sure

## Untracked removals retain ids past the history limit
- where: packages/core/src/core/scene/nodeLineage.ts:162 (unrecorded)
- scenario: In a long-lived scene with historyLimit set to 1, repeatedly add a temporary node with a fresh generated id and later remove it in scene.untracked. Each removal adds its id to vacated. History evicts the old adds, but vacated retains every id until one is reused or the lineage is reset, so memory grows with the total number of temporary nodes.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/sceneRecording.ts
- size: design
- cause: retained ids are independent of history eviction
- confidence: sure

## Nested picking stops on non-printing annotations
- where: packages/core/src/core/scene/nestedHit.ts:162 (hitLeaf)
- scenario: Give the tester the scene's layer records and render-ordered nodes, with an annotation over a content mark. Both pick methods can return the annotation because the layer gate only sees visibility and lock. The layer contract says content picking passes through annotations, as the standard scene pick source does.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/nodeGates.ts
- size: function
- cause: annotation flag omitted from nested picking
- confidence: sure

## Repeated delete and undo retains each restored node object
- where: packages/core/src/core/scene/nodeLineage.ts:45 (follow)
- scenario: Add a node, then repeatedly delete it and undo that deletion, using a fresh delete each time with branching history disabled. Every delete notes the current object. Undo links that object to a newly restored object, but the original add still holds the head of the chain. Each discarded redo entry leaves another object reachable from that head, even though the history stack stays small. An eventual undo of the add traverses the entire chain.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: strong successor chains retain obsolete node versions
- confidence: sure

## Files read

packages/core/src/core/scene/layerStack.ts
packages/core/src/core/scene/layerTypes.ts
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

<!-- done: 7 findings, files read: 17 -->
