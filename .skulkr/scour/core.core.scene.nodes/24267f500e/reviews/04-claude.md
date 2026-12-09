## createNestedHitTester picks hidden nodes (and nodes under a hidden container or on a hidden layer)
- where: packages/core/src/core/scene/nestedHit.ts:67 (hitLeaf)
- scenario: a scene node with `hidden: true` (or a child of a hidden group, or a node on a layer with `visible: false`) lies under the pointer above a visible one → `hitLeaf` returns the invisible node's id (it only skips `pickable === false` and `isGroup`), so `pickBest`/`pickOutermost` select something the user cannot see instead of the visible node beneath. `nodeGates.ts`'s header states every picker asks `nodeGates`; this one never does. Locked nodes are likewise returned, and the scene's `reachable` then drops them from the selection, so the click selects nothing rather than falling through.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/nestedHit.ts
- size: function
- cause: picker bypasses nodeGates
- confidence: likely

## createNestedHitTester's outermost pick returns a page or the page run
- where: packages/core/src/core/scene/nestedHit.ts:83 (pickOutermost / pickBest)
- scenario: in a paged scene, a click on a shape inside a page → `ancestorChain(leaf)[0]` is the page run (or the page), so a plain click answers the page structure id, which `nodeGates` says is never picked or selected; the scene's `reachable` then strips it and the click selects nothing. The outermost *content* ancestor (first non-structure node in the chain) is what should be answered.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/nestedHit.ts
- size: function
- cause: ancestor chain not trimmed of page structure
- confidence: likely

## Undoing a removal from a persisted history leaves an unregistered layout as a methodless object
- where: packages/core/src/core/scene/nodeStore.ts:238 (restoreNodeFunctions)
- scenario: a container whose `layout` strategy is not in the registry is removed; the `kit:remove` snapshot carries the node with its `layout` object but no `layoutKey` (`fnKeysOf` in treeEdits.ts drops unregistered fields silently). Once that history is persisted to JSON and replayed, revert clones the node with `layout` as a plain data object whose methods are gone, and `restoreNodeFunctions` only deletes the field when a key exists → the next layout pass calls `layout.childPoses(...)` on it and throws a TypeError. The field should be dropped (with the same warning `restoreFn` gives) when it is not a live strategy and has no key.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/nodeStore.ts, packages/core/src/core/scene/treeEdits.ts
- size: function
- cause: stale non-function field kept on restore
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
