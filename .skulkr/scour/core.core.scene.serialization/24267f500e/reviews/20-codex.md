## Undoing a field edit can overwrite a replacement node under the same ID
- where: packages/core/src/core/scene/staleReplay.ts:92 (stale)
- scenario: Record a pose edit on a node, then remove that node and add a new node with the same ID in an untracked edit. Undo checks only whether the ID exists and writes the old node's pose onto the replacement. It should skip an edit targeting a different incarnation, as replay of add and remove already does.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/opMemory.ts
- size: design
- cause: field replay checks membership without recording the target incarnation
- confidence: sure

## Undoing a move can reparent a replacement node under the same ID
- where: packages/core/src/core/scene/staleReplay.ts:63 (stale)
- scenario: Record moving a node from group A to group B. In an untracked edit replace that node with a new node under the same ID and put it at the root. Undo moves the replacement into A if the layer and tree checks pass. The recorded move belonged to the removed node.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/opMemory.ts
- size: design
- cause: tree replay checks destination validity without recording the moved node's incarnation
- confidence: sure

## Replacing a derive function leaves the node's cached geometry from the old function
- where: packages/core/src/core/scene/specShape.ts:52 (registerSpecShape, place)
- scenario: Resolve and cache the path of a mark with a stable pose and one explicit dependency. Reconcile specs with a new derivePath callback that returns a different path, leaving both poses and the dependency list unchanged. The shape op updates the callback and invalidates downstream nodes, but resolveDerivedPath still finds this mark's pose-keyed record with the same dependencies and returns the old path. The new callback should determine the next resolved path.
- evidence: read
- severity: medium
- size: line
- cause: shape writes invalidate downstream memos without clearing the changed node's own memo
- confidence: sure

## Files read

packages/core/src/core/scene/sceneSelection.ts
packages/core/src/core/scene/sceneState.ts
packages/core/src/core/scene/sceneTouches.ts
packages/core/src/core/scene/scrollOffsets.ts
packages/core/src/core/scene/serialization.ts
packages/core/src/core/scene/serializedTypes.ts
packages/core/src/core/scene/sessionHost.ts
packages/core/src/core/scene/snapshotShape.ts
packages/core/src/core/scene/snapshotShapeError.ts
packages/core/src/core/scene/specShape.ts
packages/core/src/core/scene/stackIndex.ts
packages/core/src/core/scene/staleReplay.ts
packages/core/src/core/scene/statedFields.ts

<!-- done: 3 findings, files read: 13 -->
