## unionOfChildrenVia resolves each child's descriptor from the DerivedDep wrapper, not the child node
- where: packages/core/src/core/scene/unionOfChildren.ts:26 (unionOfChildrenVia)
- scenario: register `unionOfChildrenVia(descriptor)` where `descriptor.forNode` switches on the node, as every in-repo `forNode` does (`node.data.own`, `n.kind === 'group'`, `node.pose.odd`). For each child the code calls `poseDescriptorForNode(descriptor, d)` with `d` a `DerivedDep` (`{ node, pose, path, inherited }`), which has no `data` or `kind`. So `forNode` sees `d.data === undefined` and throws a TypeError on `node.data.own`, or a `kind` test is always false and the child is measured with the base descriptor instead of its own. Either way the group's envelope comes out wrong or the derivation throws. The container itself is resolved from `node`, the real node, so the two sides answer the lookup differently. It should call `poseDescriptorForNode(descriptor, d.node)`.
- evidence: read (`DerivedDep` in nodeFnTypes.ts:13 has `node`, `pose`, `path`, `inherited` and no `data`/`kind`; `poseDescriptorForNode` hands its argument to `forNode` as is, poseDescriptor.ts:110; `forNode` callers in sceneAdapter.pasteDescriptor.test.ts:18, move.descriptor.test.ts:108, kernel3d/src/deps.ts:219 read node fields)
- severity: medium
- fix: packages/core/src/core/scene/unionOfChildren.ts
- size: line
- cause: dep wrapper passed where node expected
- confidence: sure

## Files read
packages/core/src/core/scene/strategyView.ts
packages/core/src/core/scene/testing/makeScene.ts
packages/core/src/core/scene/touchJournal.ts
packages/core/src/core/scene/treeEdits.ts
packages/core/src/core/scene/treeOrder.ts
packages/core/src/core/scene/treeReads.ts
packages/core/src/core/scene/treeShape.ts
packages/core/src/core/scene/trivialScene.ts
packages/core/src/core/scene/types.ts
packages/core/src/core/scene/unionOfChildren.ts
packages/core/src/core/scene/unitScopes.ts
packages/core/src/core/scene/useEditingSession.ts
packages/core/src/core/scene/useScene.ts
packages/core/src/core/scene/useSceneOptions.ts
packages/core/src/core/scene/worldSave.ts

<!-- done: 1 findings, files read: 15 -->
