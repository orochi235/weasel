## invalidateDependents never climbs to a `dependsOn: 'children'` container holding a dependent, so the container's hug stays stale
- where: packages/core/src/core/scene/nodeStore.ts:106 (invalidateDependents)
- scenario: a boolean group or hugging container C (`dependsOn: 'children'`) holds an edge E whose `dependsOn` names node A outside C. Moving A calls `invalidateDependents(A)`: `invalidateChildDerivedFrom(A.parent)` climbs A's chain, not E's, and the transitive walk (`dependents.transitiveDependentsOf`, dependents.ts:107) follows only explicit `dependsOn` lists. E's pose-keyed memo is dropped, but C's is not, even though C derives from E. C keeps drawing its old hull or boolean until something else invalidates it. The same gap applies in `invalidateChildDerivedFrom` for the dependents of a childDerived ancestor. The fix is to run `invalidateChildDerivedFrom(dep.parent)` for each dependent that gets dropped.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/nodeStore.ts
- size: function
- cause: invalidation climbs only the moved node's ancestors, not its dependents' ancestors
- confidence: likely

## A `kit:remove` replayed from a persisted history restores an unregistered layout as a method-less object
- where: packages/core/src/core/scene/nodeStore.ts:238 (restoreNodeFunctions)
- scenario: `removeSnapshot` (treeEdits.ts:57) clones the live node, `layout` object included, and writes a `layoutKey` only when the layout is in the registry (`fnKeysOf` is called without `onUnregistered`, so it does not throw). After the history goes through JSON, the snapshot's `layout` is a plain object with no `childPoses`, `fit`, `arrive` or `depart`. On undo, `restoreNodeFunctions` deletes the field only when a key is present, so with no key the dead object stays on the node. `runLayoutPass` then calls `layout.childPoses(...)` (layoutPass.ts:209) and throws a TypeError, where it should warn and restore the node without its layout, as a missing key does.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/nodeStore.ts, packages/core/src/core/scene/kitOps.ts
- size: function
- cause: function fields are stripped only when a registry key accompanies them
- confidence: likely

## createNestedHitTester picks hidden nodes
- where: packages/core/src/core/scene/nestedHit.ts:68 (hitLeaf)
- scenario: the leaf scan skips only `pickable === false` and `isGroup`. A node with `hidden: true`, a node under a hidden ancestor, or a node on an invisible layer is still hit. A click on empty-looking canvas selects an invisible node, or its outermost ancestor. Picking is supposed to go through `nodeGates`, whose module comment names picking as one of its readers.
- evidence: read
- severity: low
- size: function
- cause: hit test bypasses nodeGates
- confidence: likely

## Files read
packages/core/src/core/scene/layoutPass.ts
packages/core/src/core/scene/layoutTypes.ts
packages/core/src/core/scene/lockGuard.ts
packages/core/src/core/scene/minSize.ts
packages/core/src/core/scene/nestedHit.ts
packages/core/src/core/scene/nodeAsShown.ts
packages/core/src/core/scene/nodeFlags.ts
packages/core/src/core/scene/nodeFnFields.ts
packages/core/src/core/scene/nodeFnTypes.ts
packages/core/src/core/scene/nodeGates.ts
packages/core/src/core/scene/nodeLod.ts
packages/core/src/core/scene/nodeMemo.ts
packages/core/src/core/scene/nodeStore.ts

<!-- done: 3 findings, files read: 13 -->
