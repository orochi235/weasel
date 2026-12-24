## Undo skips an add whose node depends on itself
- where: packages/core/src/core/scene/treeChecks.ts:36 (newlyDependedOn)
- scenario: Add a node with an explicit id and a dependency list containing that id. The add accepts the declaration, but undo sees the added node itself in the reverse dependency index and treats the entry as stale. Removing the node would leave no surviving dependent.
- evidence: read
- severity: low
- size: line
- cause: the undo check counts the node being removed as an outside dependent
- confidence: likely

## A child list captured before the first insertion stays empty
- where: packages/core/src/core/scene/treeReads.ts:27 (childrenOf)
- scenario: Read and retain `childrenOf(group)` for a newly added empty group, then add a child to that group. The retained array stays empty while a fresh read shows the child, contrary to the live-view contract on Scene.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/kitOps.ts, packages/core/src/core/scene/treeReads.ts
- size: function
- cause: the first insertion allocates a different array from the one returned for the empty group
- confidence: sure

## hasChildren narrows a readonly child list to a mutable array
- where: packages/core/src/core/scene/treeShape.ts:9 (hasChildren)
- scenario: A caller accepts a readonly child list with an optional children field, guards with `hasChildren`, then calls `children.pop()`. The shipped predicate can provide a mutable reference to a readonly array. On a live scene list this can bypass history and leave a child with a parent link that no longer appears in traversal.
- evidence: read
- severity: medium
- size: line
- cause: the predicate drops readonly from the narrowed field
- confidence: sure

## Hook-created sessions stop following their source's read-only switch until the host renders
- where: packages/core/src/core/scene/useEditingSession.ts:18 (useEditingSession)
- scenario: Pass an editing session to the hook without an explicit readOnly option, then call setReadOnly(true) on the source from a viewer control. The source notifies its subscribers, but the hook never subscribes to it. The child session remains writable until an unrelated host render, even though the hook computes its implicit mode from the source.
- evidence: read
- severity: medium
- size: function
- cause: a reactive source flag is sampled only during render
- confidence: sure

## A child layout effect can edit during a switch to read-only
- where: packages/core/src/core/scene/useEditingSession.ts:22 (useEditingSession)
- scenario: A host changes readOnly to true and passes its hook-created session to a child that applies a pending edit in a layout effect. The child's layout effect runs before the host's layout effect turns the gate on, so the edit commits during the update that made the viewer read-only.
- evidence: read
- severity: medium
- size: design
- cause: the read-only gate is synchronized in a later layout effect
- confidence: sure

## Default composition can return a pose outside its declared type
- where: packages/core/src/core/scene/useSceneOptions.ts:13 (UseSceneOptions)
- scenario: Use a RectPose subtype with a required transform tuple and omit composition. The option type accepts it. A mirrored parent and mirrored child cancel out when folded by the default rigid composition, whose withLinear removes the resulting identity transform. The composed pose is still typed with a required transform, so a consumer that destructures it throws.
- evidence: read
- severity: medium
- size: design
- cause: a RectPose subtype is assumed closed under rigid composition
- confidence: sure

## Redoing a removal discards an intervening untracked reparent on the next undo
- where: packages/core/src/core/scene/treeChecks.ts:79 (cannotTake)
- scenario: Remove a child of A, undo, move that restored child under B in scene.untracked, then redo and undo the removal. The redo check accepts the same incarnation under B and the replay detaches it there, but the following undo restores the captured location under A. The undo/redo pair has undone an untracked edit.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/treeEdits.ts, packages/core/src/core/scene/kitOps.ts
- size: function
- cause: redo accepts a changed attachment while undo reuses the original snapshot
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
