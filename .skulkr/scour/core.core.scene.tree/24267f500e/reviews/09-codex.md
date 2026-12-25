## A retained children view misses the first child
- where: packages/core/src/core/scene/treeReads.ts:26 (childrenOf)
- scenario: Read and retain childrenOf(parent) for a newly created childless mark, then add a child under it. The retained array stays empty because it was a fallback array, despite Scene documenting childrenOf as a live view.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/nodeStore.ts, packages/core/src/core/scene/kitOps.ts
- size: design
- cause: child arrays are allocated on first attachment
- confidence: sure

## Redoing a removal can erase an untracked reparent
- where: packages/core/src/core/scene/treeChecks.ts:85 (cannotTake)
- scenario: Remove a child from A, undo, then move the same child into B in an untracked edit. Redo passes because the node is the same, has no children or dependents, and was originally a detached root. Redo detaches from B, and the next undo restores under A using the old snapshot. The redo is stale because its snapshot cannot reverse the removal it actually performs.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/treeChecks.ts
- size: function
- cause: replay does not verify the live parent of a detached root
- confidence: sure

## childrenOf documents paint order but returns sibling order
- where: packages/core/src/core/scene/types.ts:120 (Scene.childrenOf)
- scenario: Under one parent insert a child on the top layer, then append another on the parent's lower layer. childrenOf lists the top-layer child first, but renderOrder paints the lower-layer child first. A caller using the documented order to choose the topmost child gets the wrong id.
- evidence: read
- severity: low
- size: line
- cause: API documentation conflates tree order with layer-major paint order
- confidence: sure

## Descendant layout effects can write during the read-only transition
- where: packages/core/src/core/scene/useEditingSession.ts:22 (useEditingSession)
- scenario: A host changes its existing session's readOnly prop from false to true and passes the session to a child whose layout effect runs on that update and writes to the session. React runs the child's layout effect before the host's layout effect, so the scene accepts that edit during the commit for readOnly=true.
- evidence: read
- severity: medium
- size: design
- cause: the new gate value takes effect after descendant layout effects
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

<!-- done: 4 findings, files read: 16 -->
