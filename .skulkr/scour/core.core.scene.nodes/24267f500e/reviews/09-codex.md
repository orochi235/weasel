## Nested picking can return an ancestor explicitly excluded from picking
- where: packages/core/src/core/scene/nestedHit.ts:65 (ancestorChain)
- scenario: A pickable child sits inside a group with pickable set to false. The leaf scan accepts the child, then plain picking returns the non-pickable group and Alt stepping can land on it too. The chain should skip that group and retain the reachable child.
- evidence: read
- severity: medium
- size: function
- cause: the ancestor chain filters only page structure
- confidence: sure

## Peer removals retain an entry for every id that is never restored
- where: packages/core/src/core/scene/nodeLineage.ts:94 (createPeerTakes)
- scenario: During a collaborative session, a peer repeatedly adds and deletes marks with fresh ids. Each deletion leaves a string key and WeakRef in the receiving scene even after the node is collected. Ordinary permanent deletions should stop occupying lineage storage once their node is no longer held.
- evidence: read
- severity: medium
- size: design
- cause: weak values in an unbounded strong-key map
- confidence: sure

## Resizing a turned layout container moves children omitted from the result
- where: packages/core/src/core/scene/layoutPass.ts:246 (apply)
- scenario: In a rigid-composition scene, a layout hook grows a 90-degree container from width 100 to 120 at its existing corner and returns poses only for the children it rearranged. Changing the dimensions changes the center of rotation, so an omitted child's unchanged local pose acquires a different world position. LayoutArrival documents that a child omitted from its world-pose map keeps its pose.
- evidence: read
- severity: medium
- size: function
- cause: changing the parent frame without rebasing omitted child poses
- confidence: sure

## Applying a node lock can leave dependent paths showing the unlocked state
- where: packages/core/src/core/scene/nodeFlags.ts:49 (createNodeFlags)
- scenario: A connector derives a path from an endpoint and returns null while the endpoint's node.locked is true. After the path has been cached, setLocked on the endpoint leaves it drawn. The dependency record compares node identity, data, layer and pose, all unchanged by this edit. The lock write needs to invalidate the cached derivation on apply and revert.
- evidence: read
- severity: medium
- size: line
- cause: only hidden flag changes invalidate dependents
- confidence: sure

## Nested picking ignores visibility and locks on scene layers
- where: packages/core/src/core/scene/nestedHit.ts:57 (gatesNow)
- scenario: An adapter supplies scene nodes on two layers, with the top node on a hidden or locked layer. Neither leaf picking nor ancestor resolution sees the layer state, so the top node can be picked through either entry point. Picking should pass over the hidden or locked candidate.
- evidence: read
- severity: medium
- size: design
- cause: the adapter contract cannot pass layer state to the gates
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
