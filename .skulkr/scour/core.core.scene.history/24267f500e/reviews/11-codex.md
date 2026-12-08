## Journal handles returned by an editing session lose that session's selection context
- where: packages/core/src/core/scene/editingSession.ts:107 (createEditingSession)
- scenario: Open a journal with session.history.beginJournal while the session and the document have different selections, then call applyOps or undo on the returned handle. The wrapper scopes the begin call only. Later journal calls capture and restore the document's default selection instead of the selection of the editing session that opened the handle.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneJournals.ts
- size: design
- cause: returned journal methods escape the acting-session wrapper
- confidence: sure

## A derivation in a second scene can be mistaken for a cycle
- where: packages/core/src/core/scene/effectivePose.ts:112 (derivedPoseIn)
- scenario: A custom pose derivation reads the effective pose of a node in another scene, and both nodes use the same explicit id. Even with an acyclic dependency graph, the inner read falls back to the authored pose because that id is already resolving in the outer scene. The outer node is placed using the wrong pose.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: global recursion guard keyed only by node id
- confidence: sure

## A document dependency exposes the live scene through its scene member
- where: packages/core/src/core/scene/effectivePose.ts:297 (SceneDep.scene)
- scenario: Use documentDepOf on a live scene, then resolve a related node through the dependency's scene, using effectivePose on that source. A pending preview reaches the result. The equivalent derivedDepOf(documentOf(scene), …) call yields a source with empty overrides and resolves the authored state.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: document reading does not follow the exposed source
- confidence: sure

## Stale layer moves can put a child below its parent
- where: packages/core/src/core/scene/layerOps.ts:74 (placeLayer)
- scenario: With empty layers A below B, move A above B as a tracked edit. In an untracked edit add a parent on B and a child on A. Undo the move. Replay checks that A still exists and places it below B, even though the resulting order violates the child-layer floor that the public moveLayer checks.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/layerStack.ts, packages/core/src/core/scene/staleReplay.ts
- size: function
- cause: replay bypasses layer order validation
- confidence: sure

## Replaying an add under a missing parent leaves an orphan in the scene
- where: packages/core/src/core/scene/kitOps.ts:200 (registerAdd)
- scenario: Replay an observed kit:add for a child into a replica that lacks the child's parent. The handler puts the child in state.nodes before attach throws on the missing parent. The op is logged for rollback only after its handler succeeds, so replay throws while get(childId) still finds the orphan, and retry after restoring the parent fails on an id collision.
- evidence: read
- severity: high
- fix:
- size: function
- cause: node inserted before attachment validation
- confidence: sure

## Replaying a move to a missing parent detaches the node before throwing
- where: packages/core/src/core/scene/kitOps.ts:72 (movesNode)
- scenario: Replay a recorded move for a node the replica holds into a parent it lacks. The handler detaches the node from its current sibling list before the destination lookup throws. The failed op has no rollback entry, so the node remains in the id map with its old parent pointer while the parent's child list no longer contains it.
- evidence: read
- severity: high
- fix:
- size: function
- cause: destructive detach precedes destination validation
- confidence: sure

## A multi-root replayed removal can detach nodes before discovering a missing target
- where: packages/core/src/core/scene/kitOps.ts:245 (registerRemove)
- scenario: Replay a removeMany entry for two roots into a replica holding only the first root in the payload's detach order. The first detach succeeds and the second throws. The operation has yet to reach its rollback logging, leaving the first root in the id map and missing from the root list.
- evidence: read
- severity: high
- fix:
- size: function
- cause: multi-root removal mutates before validating all targets
- confidence: sure

## Replaying the inverse of a removal silently overwrites an existing node
- where: packages/core/src/core/scene/kitOps.ts:264 (registerRemove)
- scenario: Replay a remote undo of a removal of root X into a replica that has already added a different node with id X. The restore loop replaces the existing node in the map and attaches X again, leaving two root-list entries for the same id. The replay should reject the collision before changing the tree.
- evidence: read
- severity: high
- fix:
- size: function
- cause: remove reversion restores ids without collision checks
- confidence: sure

## Replaying a layer removal can strand locally added nodes
- where: packages/core/src/core/scene/layerOps.ts:62 (registerLayerOps)
- scenario: Remove an empty user layer in one scene and replay that edit in a replica where a node has since been added to the layer. The handler removes the layer record and reports success, leaving the node tagged to a nonexistent layer. The replica should reject the edit and retain its layer and node.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fresh layer replay skips the occupied-layer check
- confidence: sure

## Pruning restored history leaves deleted nodes' ids reserved
- where: packages/core/src/core/scene/historyFacade.ts:172 (createSceneHistory)
- scenario: Restore a history whose undo entries name deleted nodes, then prune all those entries. A custom generator that cycles through those now-free ids still skips them and eventually throws if its pool is exhausted. The ids can no longer reappear through history and should be usable again. Dropping a restored redo future has the same problem.
- evidence: read
- severity: low
- fix:
- size: design
- cause: restored-id index outlives the entries it indexed
- confidence: sure

## Editing session subscribers hear selection changes from the default session
- where: packages/core/src/core/scene/editingSession.ts:80 (sessionMembers)
- scenario: Subscribe to an editing session and then select a node using the document's setSelection. The editing session's own selection and getVersion stay the same, but the callback runs because it subscribes directly to the document's combined content-and-selection emitter. A session subscription is supposed to hear document changes and its own selection.
- evidence: read
- severity: low
- fix:
- size: function
- cause: forwarding the default session's combined notification stream
- confidence: sure

## Derived poses lose the receiver of custom childrenOf methods
- where: packages/core/src/core/scene/effectivePose.ts:110 (derivedPoseIn)
- scenario: Supply a PoseSource with a method childrenOf(id) that reads this.childrenById, and resolve a node with dependsOn set to 'children'. The method is passed as a bare callback to dependencyIdsOf, which calls it without the source receiver and throws. Dependency path resolution on the same source preserves the receiver.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbound structural source method
- confidence: sure

## Resolving inherited paint yields a value outside the declared return type
- where: packages/core/src/core/scene/inheritedPaint.ts:112 (ResolvedPaintFields)
- scenario: Call withInheritedPaint with a data type whose fill is exactly Inherit and a resolved solid fill. The returned fill is typed as undefined because excluding Inherit leaves never, even though the function actually returns the solid fill. With no inherited paint it returns null, which the same type also excludes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inherited sentinel removed without adding its replacement value types
- confidence: sure

## Files read

packages/core/src/core/scene/editingSession.ts
packages/core/src/core/scene/effectivePose.ts
packages/core/src/core/scene/fieldEdits.ts
packages/core/src/core/scene/fontReads.ts
packages/core/src/core/scene/frameFixture.ts
packages/core/src/core/scene/historyFacade.ts
packages/core/src/core/scene/historyForm.ts
packages/core/src/core/scene/historyIds.ts
packages/core/src/core/scene/index.ts
packages/core/src/core/scene/inheritedPaint.ts
packages/core/src/core/scene/kitOps.ts
packages/core/src/core/scene/kitRegistry.ts
packages/core/src/core/scene/layerOps.ts
packages/core/src/core/scene/layerStack.ts
packages/core/src/core/scene/layerTypes.ts

<!-- done: 13 findings, files read: 15 -->
