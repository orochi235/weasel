## Removal redo accepts a reparented root but invalidates its former container
- where: packages/core/src/core/scene/treeChecks.ts:87 (cannotTake)
- scenario: Remove a child from group A and undo, then move it untracked into group B whose derived pose depends on its children. Redo accepts the root at its new parent. The removal op detaches it from B but invalidates child derivation at the snapshot parent A, leaving B's cached bounds stale. Redo should reject the changed placement or invalidate the actual parent.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/kitOps.ts
- size: function
- cause: live detachment paired with snapshot invalidation
- confidence: sure

## A retained children view misses the first child
- where: packages/core/src/core/scene/treeReads.ts:26 (childrenOf)
- scenario: Read and retain childrenOf(group) on a newly added empty group, then add a child under it. The retained array remains empty, although Scene promises that childrenOf returns a live view. Once there has been a child, the same sequence with a later add works because siblingsOf has allocated the persistent array.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/nodeStore.ts
- size: function
- cause: transient fallback array before first attachment
- confidence: sure

## The child list documentation gives the wrong paint order across layers
- where: packages/core/src/core/scene/types.ts:120 (Scene.childrenOf)
- scenario: Add a top-layer child and then a bottom-layer child to a bottom-layer group. childrenOf lists the top-layer child first, but renderOrder paints the bottom-layer child first. A consumer using the documented order to pick the topmost overlapping child selects the wrong one.
- evidence: read
- severity: low
- size: line
- cause: sibling order documented as paint order
- confidence: sure

## Unknown IDs expand into live dependents despite the removalClosure contract
- where: packages/core/src/core/scene/treeEdits.ts:153 (removalClosure)
- scenario: Declare a live node's dependsOn list with an ID that has yet to arrive, which Scene.setDependsOn explicitly supports. Query removalClosure with just that absent ID. The store follows the reverse dependency index and returns the live dependent too, although the public contract says IDs outside the scene come back unchanged.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/nodeStore.ts
- size: function
- cause: dependency traversal starts at missing nodes
- confidence: sure

## hasChildren narrows readonly arrays to mutable arrays
- where: packages/core/src/core/scene/treeShape.ts:9 (hasChildren)
- scenario: A consumer checks hasChildren(scene.get(group)!) and then calls node.children.reverse() inside the branch. The guard allows this to typecheck even though the child list is readonly. Reversing it mutates the actual sibling list without recording an edit or invalidating the cached render order.
- evidence: read
- severity: medium
- size: line
- cause: mutable array in the type predicate
- confidence: sure

## A read-only change arrives after descendant layout effects
- where: packages/core/src/core/scene/useEditingSession.ts:22 (useEditingSession)
- scenario: Switch an existing session to readOnly in the same render as a descendant's layout effect that reads session.readOnly before committing an edit. React runs descendant layout effects before the owner's layout effect. The descendant still sees a writable session and its edit reaches the document during the transition.
- evidence: read
- severity: medium
- size: design
- cause: permission update deferred to ancestor layout effect
- confidence: sure

## Redoing a removal discards untracked changes on the next undo
- where: packages/core/src/core/scene/treeChecks.ts:85 (cannotTake)
- scenario: Remove a mark, undo, and use untracked to set its pose to a new position. Redo the removal and undo it again. The check accepts the same node incarnation, and the revert restores the pose from the original removal snapshot, losing the untracked position even though Scene.untracked promises undo and redo never restore an untracked write.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/treeEdits.ts, packages/core/src/core/scene/kitOps.ts
- size: design
- cause: repeated removal always restores the first snapshot
- confidence: sure

## Files read

packages/core/src/core/scene/strategyView.ts
packages/core/src/core/scene/testing/makeScene.ts
packages/core/src/core/scene/touchJournal.ts
packages/core/src/core/scene/treeChecks.ts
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

<!-- done: 7 findings, files read: 16 -->
