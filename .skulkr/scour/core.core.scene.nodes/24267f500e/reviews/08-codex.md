## Nested picking can return an explicitly unpickable container
- where: packages/core/src/core/scene/nestedHit.ts:65 (ancestorChain)
- scenario: Give a container pickable: false and an ordinary pickable child, and click inside the child. The leaf scan correctly finds the child, but both plain pick paths promote it to the unpickable container. Alt-clicking down a longer chain can likewise step onto an unpickable intermediate node. The chain should omit those targets while leaving their pickable children reachable.
- evidence: read
- severity: medium
- size: line
- cause: pickability checked only during the leaf scan
- confidence: sure

## Nested hit testing loses inherited flags for adapters that store hierarchy separately
- where: packages/core/src/core/scene/nestedHit.ts:57 (gatesNow)
- scenario: Use the documented adapter shape with pose and flags on each object and the hierarchy supplied by getParent. Lock or hide a group and click a child. The gates stop at the child because getNode returns no parent field, while ancestorChain follows getParent and may return the locked or hidden group. Both paths should honor the same hierarchy and skip that subtree.
- evidence: read
- severity: medium
- size: function
- cause: separate sources of parent relationships
- confidence: sure

## Locking a dependency leaves cached derivations stale
- where: packages/core/src/core/scene/nodeFlags.ts:49 (createNodeFlags)
- scenario: Create a connector whose derivePath reads deps[0].node.locked to omit its path while the endpoint is locked. Resolve the path, then call setLocked on its endpoint. The endpoint changes in place, so depMemo sees the same node, pose, data and layer, and the cached path is still returned. The reverse operation can likewise leave a path missing after unlock or undo. Invalidate the connector in both directions of the lock op.
- evidence: read
- severity: medium
- size: line
- cause: invalidation is conditional on the hidden flag
- confidence: sure

## A derivation reading its own hidden flag keeps its pre-edit result
- where: packages/core/src/core/scene/nodeFlags.ts:49 (createNodeFlags)
- scenario: A derivePath callback returns null when its own node.hidden is true. After setHidden(true), query the path directly through the scene's derivation API. The memo still has the old path because invalidateDependents walks other nodes and the edited node's identity, pose, data, and dependencies are unchanged. The same omission applies to callbacks that read their own locked flag.
- evidence: read
- severity: low
- size: function
- cause: flag edits omit the edited node's own derivation memo
- confidence: likely

## Replaying permanent removals retains every removed node ID
- where: packages/core/src/core/scene/nodeLineage.ts:96 (createPeerTakes)
- scenario: Keep two scenes synchronized by feeding history steps from one into replay on the other, as in scene.replay.test.ts. Repeatedly insert and permanently remove fresh IDs on the source. The peer accumulates one Map key and WeakRef per ID, even after its node is collected. Only an inverse remove for that ID or a history reset deletes the key, so a long-running peer grows with total removals rather than retained history.
- evidence: read
- severity: medium
- size: design
- cause: weak values in an unbounded strong-key map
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

<!-- done: 5 findings, files read: 15 -->
