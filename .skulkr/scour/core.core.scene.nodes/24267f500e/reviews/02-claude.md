## A hugging container keeps a stale derived pose when a child's own derivation changes because of a node outside it
- where: packages/core/src/core/scene/nodeStore.ts:107 (invalidateDependents)
- scenario: group G has `dependsOn: 'children'` and hugs its children (`derivePose`). One child is an edge E with `dependsOn: [A]`, where A sits outside G. Moving A calls `invalidateDependents(A)`. That walks up from A's parent, which never reaches G, and then drops E's pose-keyed memo through `dependents.transitiveDependentsOf(A)`. G is E's parent, but nothing walks up from E, so G's memo stays. G's derivation reads its children's effective (derived) poses (`depsAsRead` hands a `'children'` reader `createSceneDep`, effectivePose.ts:190). Its memo is keyed on G's own pose and data, which did not change, so G keeps the hug box around E's old route. It should be dropped like any other dependent of a moved node. The same gap applies inside `invalidateChildDerivedFrom` (line 125): an explicit dependent of a hugging ancestor has its memo dropped, but that dependent's own hugging ancestors do not.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/nodeStore.ts
- size: function
- cause: the dependents walk never climbs to the dependents' hugging ancestors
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

<!-- done: 1 findings, files read: 13 -->
