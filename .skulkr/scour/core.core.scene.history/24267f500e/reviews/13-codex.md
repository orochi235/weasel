## A suspended journal cannot be resumed through another editing session of the same scene
- where: packages/core/src/core/scene/editingSession.ts:113 (actingHistory)
- scenario: Open and suspend a journal through session A, then pass that Journal to session B's history.resumeJournal. B forwards A's wrapper as-is because its reverse map only knows B's wrappers. The scene facade and journal engine cannot resolve that wrapper, so resume throws even though both histories refer to the same document and the underlying journal is resumable.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneJournals.ts
- size: function
- cause: journal wrapper identity is unwrapped only by its originating facade
- confidence: sure

## Persisting a layout edit turns an unregistered strategy into a layout removal
- where: packages/core/src/core/scene/fieldEdits.ts:125 (setLayout)
- scenario: Install an inline LayoutStrategy with setLayout, undo it, and save the scene and history. The saved head has no layout and can load exactly. Strict history restore accepts kit:setLayout, but redo reads the absent toKey as an instruction to remove the layout. The entry claims to redo the installation and silently leaves the layout absent.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/kitOps.ts, packages/core/src/core/scene/opTable.ts
- size: design
- cause: absence of a registry key encodes both no layout and an unsaved layout
- confidence: sure

## Peer replay can create a cycle by moving a group under its own descendant
- where: packages/core/src/core/scene/kitOps.ts:71 (movesNode)
- scenario: Two scenes start with root groups A and B. One moves A under B while the other moves B under A. Replay the first move on the second scene. Both ids exist, so the handler detaches A and attaches it under B, creating a cycle. The regular move API rejects that placement. Descendant walks can then recurse until they overflow.
- evidence: read
- severity: high
- fix: packages/core/src/core/scene/treeChecks.ts
- size: function
- cause: recorded move checks destination existence without checking ancestry
- confidence: sure

## Peer replay can restore or insert nodes onto a layer the receiving scene removed
- where: packages/core/src/core/scene/kitOps.ts:198 (registerAdd)
- scenario: Two scenes share an empty user layer. One deletes it and the other adds a root mark to it. Replay the add on the scene that deleted the layer. It installs a mark whose layer has no record. A render walk by layer cannot visit it. The inverse of a recorded removal likewise reinstalls nodes without checking that their layers still exist.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/treeChecks.ts
- size: function
- cause: recorded add and remove reversal bypass layer membership checks
- confidence: sure

## Peer replay can place a child below its parent's layer
- where: packages/core/src/core/scene/kitOps.ts:88 (registerSetLayer)
- scenario: One scene re-layers a root mark to the bottom layer while another has moved that mark under a group on the top layer. Replaying the first scene's relayer assigns the bottom layer and leaves the mark under the group. The documented parent layer rule is violated. Fresh replay of kit:move and kit:add likewise omits the parent layer check when the receiving scene's parent is on a different layer.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/treeChecks.ts
- size: function
- cause: recorded placements bypass the parent layer constraint
- confidence: sure

## Peer replay of a removal can strand new children
- where: packages/core/src/core/scene/kitOps.ts:246 (registerRemove)
- scenario: One scene removes an empty group while the other adds a child to it. Replay the removal on the second scene. It detaches and deletes the group named in the original snapshot and leaves the new child in the node map with a parent id that no longer exists. The child disappears from the rendered tree and later operations requiring its parent throw.
- evidence: read
- severity: high
- fix: packages/core/src/core/scene/treeChecks.ts
- size: function
- cause: recorded removal trusts the source snapshot's subtree membership
- confidence: sure

## Undo history silently loses inline node functions when the saved head omits the node
- where: packages/core/src/core/scene/kitOps.ts:215 (registerAdd)
- scenario: Add a group with an inline derivePose function and undo the add. Save the now-empty scene and its redo history through JSON. On reload, strict history restore succeeds, but redo creates the group without derivePose. Its bounds stop tracking its children. The live add stores the function in addedFns, while the saved payload carries only registered keys. Undoing a persisted removal has the same loss for unregistered function fields after JSON drops them from the saved node.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/treeEdits.ts, packages/core/src/core/scene/opTable.ts
- size: design
- cause: history payloads omit unregistered function fields without marking the entries unresolvable
- confidence: sure

## Automatic history eviction leaves restored node ids reserved
- where: packages/core/src/core/scene/historyFacade.ts:218 (createSceneHistory)
- scenario: Restore a history containing a redo that adds a node, then make a different tracked edit that discards the redo. Even though the node is absent and the add is no longer reachable, the scene's generateId wrapper continues skipping that id. The reservation also outlives automatic undo eviction at historyLimit. Explicit dropRedo and prune refresh the set when they change the stacks, but the normal entry path bypasses that refresh.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/sceneRecording.ts
- size: function
- cause: restored id reservations update for explicit retention calls only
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
packages/core/src/core/scene/insertLayer.ts
packages/core/src/core/scene/keptWorldPoses.ts
packages/core/src/core/scene/kitOps.ts
packages/core/src/core/scene/kitRegistry.ts
packages/core/src/core/scene/layerOps.ts
packages/core/src/core/scene/layerStack.ts
packages/core/src/core/scene/layerTypes.ts

<!-- done: 8 findings, files read: 17 -->
