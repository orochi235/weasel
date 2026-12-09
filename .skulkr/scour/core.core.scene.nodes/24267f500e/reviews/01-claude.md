## A `dependsOn: 'children'` container that holds a derived node does not refit when that node's source moves
- where: packages/core/src/core/scene/nodeStore.ts:104 (invalidateDependents)
- scenario: edge E has `dependsOn: ['A']` and is a child of group G with `dependsOn: 'children'` (G hugs what it holds). Moving A calls `invalidateDependents(A)`. It walks `invalidateChildDerivedFrom` up from A's parent only, then drops E's pose-keyed slots through the dependents index. The ancestor walk never runs from E's parent, so G's memoized derived pose (keyed on G's own pose, which did not change) is still served, and G's hug box stays the size it was before E re-routed. The same gap applies in `invalidateChildDerivedFrom` itself: it drops each childDerived ancestor's dependents but never walks up from those dependents. Expected: every node whose memo is dropped also invalidates its own `'children'`-deriving ancestors.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/nodeStore.ts
- size: function
- cause: ancestor walk run only from the moved node, not from each invalidated dependent
- confidence: likely

## createNestedHitTester picks hidden and locked nodes
- where: packages/core/src/core/scene/nestedHit.ts:68 (hitLeaf)
- scenario: a scene adapter whose `getNodes()` returns scene nodes, one of them carrying `hidden: true` (or sitting under a hidden or locked ancestor, or on a hidden layer) and lying over a visible node. A click there returns the hidden node's outermost ancestor from `pickOutermost` / `pickBest`, so the user selects something not drawn or locked. `nodeGates` says picking asks there, but this tester skips only `pickable === false` and `isGroup`. Expected: skip a node that is hidden or locked, as the scene's own pick does, at least for its own `hidden`/`locked` flags.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/nestedHit.ts
- size: function
- cause: gate checks not applied in the leaf scan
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

<!-- done: 2 findings, files read: 13 -->
