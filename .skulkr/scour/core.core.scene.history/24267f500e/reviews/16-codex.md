## A suspended journal cannot be resumed through a second session on the same document
- where: packages/core/src/core/scene/editingSession.ts:113 (actingHistory)
- scenario: Open and suspend a journal through session A, then pass that handle to session B's history.resumeJournal. B's wrapper-to-scene map has never seen A's handle, so it forwards the wrapper through both the scene and engine identity checks and resume throws. Both sessions share the history that opened the journal. Passing the handle to the document's history fails for the same reason.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneJournals.ts
- size: design
- cause: session-local journal unwrapping
- confidence: sure

## Derived poses can retain the node's old layer after relayering
- where: packages/core/src/core/scene/effectivePose.ts:128 (derivedPoseIn)
- scenario: Give a mark an explicit dependency and a derivePose callback that offsets the dependency's pose based on the deriving mark's own layer. Read the pose, then move the mark to another visible layer in an absolute-pose scene. The callback receives the whole node, but the cache checks its pose and data references and its dependency's inputs. The relayer op invalidates consumers of the mark and leaves the mark's own cached pose in place.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/kitOps.ts
- size: function
- cause: relayering invalidates downstream memo slots only
- confidence: sure

## Best-effort restore notifies scene subscribers for a rejected snapshot
- where: packages/core/src/core/scene/historyFacade.ts:155 (restoreHistory)
- scenario: Try to recover a saved snapshot whose scene form is current but whose engine version is unsupported. The engine reports restored: false and leaves its version and stacks alone, yet the facade recomputes reservations and notifies scene subscribers. A rejected snapshot with an unsupported scene form returns without a notification.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ignored restore success flag
- confidence: sure

## Recording already-applied ops inside a batch silently drops entry options
- where: packages/core/src/core/scene/historyFacade.ts:187 (history.recordEntry)
- scenario: Supply a saved selectionBefore when using history.recordEntry inside scene.batch. Outside a batch the engine uses that selection on undo. Inside a batch joinApplied consumes the ops alone, so undo uses the batch's captured selection even when the caller supplied a different one. An explicit coalesceKey is likewise accepted and ignored.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/recorder.ts
- size: design
- cause: entry options have no representation on the batch join path
- confidence: sure

## Replay can add a node to a layer the receiving scene has removed
- where: packages/core/src/core/scene/kitOps.ts:191 (registerAdd)
- scenario: A peer adds a top-level node on user layer Sketch while the receiver independently removes the empty layer. Forward the peer's recorded add via Scene.replay. The fresh replay bypasses stale-history checks, and the add handler checks id and parent membership only. Replay succeeds and leaves a node tagged to a layer the receiver does not hold, instead of rejecting the step as divergent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing layer validation on add replay
- confidence: sure

## Replay can move a container under its own descendant
- where: packages/core/src/core/scene/kitOps.ts:71 (movesNode)
- scenario: Start with groups A and B at root in both scenes. Move B under A on the receiver and move A under B on the sender. Forward the sender's move. The receiver finds B, then detaches A from the roots and attaches it under B, creating a cycle. A move whose destination no longer fits should reject before detaching.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: move replay checks destination existence without checking ancestry
- confidence: sure

## Replay can relayer a child below its parent
- where: packages/core/src/core/scene/kitOps.ts:88 (registerSetLayer)
- scenario: On both peers start with a parent on layer Low and its child on Top, with Middle between them. On the receiver raise the whole subtree to Top. On the sender move only the child to Middle and forward that edit. The replay handler confirms Middle exists and writes the child's layer, leaving it below its parent. The same edit through Scene.setLayer would refuse it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replay validates layer existence without checking the tree's layer order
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

<!-- done: 7 findings, files read: 17 -->
