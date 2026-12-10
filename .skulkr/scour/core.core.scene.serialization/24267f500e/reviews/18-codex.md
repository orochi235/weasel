## Undoing an add can strand a live node's dependency
- where: packages/core/src/core/scene/staleReplay.ts:79 (stale)
- scenario: Add A as a recorded edit, then add a root B that depends on A in an untracked edit. Undo A's add. Because A has no children, replay deletes it and leaves B pointing at a missing node. The stale guard should skip the undo, as it does before replaying a removal with outside dependents.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/staleReplay.ts
- size: line
- cause: missing dependent check on add reversal
- confidence: sure

## Reusing a removed id within a batch inherits the old node's view state
- where: packages/core/src/core/scene/sessionHost.ts:78 (forgetGone)
- scenario: Apply a scroll offset and pose preview to A, then remove A and add a new node with id A in the same batch. The settled callback sees that A exists and clears neither store, so the replacement acquires the old node's view state. The removed node's state should only survive if the edit restores that node during rollback.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sessionHost.ts, packages/core/src/core/scene/kitOps.ts
- size: design
- cause: deferred cleanup checks id membership only
- confidence: sure

## Renames and empty layer changes leave the render worker's layer stack stale
- where: packages/core/src/core/scene/sceneTouches.ts:107 (noteOp)
- scenario: Once a render worker has the scene, add an empty user layer and then add a mark to it. The layer add creates no journal record, so sceneDiff sends only the subsequent mark delta and its order, referring to a layer the worker never received. Removing or renaming an empty layer likewise leaves the worker snapshot out of sync. These layer changes need to trigger the diff's whole-scene path, where it compares the layer stack.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneTouches.ts
- size: line
- cause: touch feed ignores serialized layer changes
- confidence: sure

## A touched dependency chain is traversed quadratically
- where: packages/core/src/core/scene/sceneTouches.ts:169 (reached)
- scenario: In a scene with a long chain of dependent nodes, change the first node and ask for changesSince. The first queue item traverses the full chain, then every queued dependent traverses its whole suffix again before the output set discards the repeats. A single edit in a chain of 10,000 nodes drives roughly 50 million dependency visits on the index refresh path. Expanding only direct edges lets the existing queue and set visit each node once.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneTouches.ts
- size: function
- cause: transitive walks nested inside a closure walk
- confidence: sure

## Scrolled children keep a stale frame when a parent preview mutates in place
- where: packages/core/src/core/scene/scrollOffsets.ts:88 (memoScroll)
- scenario: Scroll a root container, preview its pose, and render its children. Mutate that same preview pose object's x and republish the override as supported by createSceneOverrides. The preview store calls markPoseEdited, but memoScroll compares only object identities, so the children continue to compose under the old scrolled frame until the scroll offset or pose object is replaced.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/scrollOffsets.ts, packages/core/src/core/scene/composeFrame.ts
- size: function
- cause: scroll memo ignores pose edit generation
- confidence: sure

## Adding scroll support drops class-based pose adapter methods
- where: packages/core/src/core/scene/scrollOffsets.ts:125 (viewPoseAdapter)
- scenario: Pass a class instance implementing PoseAdapter with prototype methods getPose and getParent to the exported viewPoseAdapter, with a regular scene that supports scrolling. The spread omits both methods even when no container is currently scrolled, so composeWorldPose throws when it tries getParent. The wrapper needs to delegate to the original adapter.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/scrollOffsets.ts
- size: function
- cause: spread drops inherited methods
- confidence: sure

## A malformed pasteboard setting silently changes page placement
- where: packages/core/src/core/scene/snapshotShape.ts:100 (nodeShapeFault)
- scenario: Load a snapshot with pageRun containing pasteboard set to the string "true", for example from an importer carrying string-valued settings. The layout validator ignores pasteboard and the loader accepts it, but pasteboardOn requires literal true, so later placement can move content onto a page. Snapshot validation should reject the non-boolean with a SnapshotShapeError.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/snapshotShape.ts
- size: line
- cause: page-run validation checks only layout fields
- confidence: sure

## Saving and restoring history loses the inverse of a skipped replay
- where: packages/core/src/core/scene/staleReplay.ts:139 (skips)
- scenario: Record an add of A, remove A in an untracked edit, then undo. The undo skips because A is already absent. Save the scene and its history, reload both, and redo. The rebuilt add resurrects A, whereas redo in the original scene consumes the skip and leaves A absent.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/staleReplay.ts, packages/core/src/core/scene/sceneRecording.ts, packages/core/src/core/scene/historyFacade.ts
- size: design
- cause: inverse skip state lives only in a payload-keyed WeakMap
- confidence: sure

## Undo can delete an unrelated replacement node with the same id
- where: packages/core/src/core/scene/staleReplay.ts:79 (stale)
- scenario: Record the addition of a leaf with an explicit id. In an untracked edit, remove it and add another leaf with the same id and different data. Undo the original addition. The guard finds a childless node under that id and deletes the replacement, even though the node that the recorded add created is already gone.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/staleReplay.ts, packages/core/src/core/scene/sceneRecording.ts
- size: design
- cause: replay checks id membership without node incarnation
- confidence: sure

## Abandoned sessions leave an accumulating table of weak references
- where: packages/core/src/core/scene/sessionHost.ts:104 (open)
- scenario: Repeatedly open and discard temporary sessions over a long-lived document without edits or changesSince polling, as in a viewer that remounts read-only panels. Even after garbage collection removes the sessions, each WeakRef wrapper stays in opened. The set can grow for the lifetime of the document because only each sweeps it and open never does.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/sessionHost.ts
- size: function
- cause: weak reference wrappers only pruned on enumeration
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
packages/core/src/core/scene/stackIndex.ts
packages/core/src/core/scene/staleReplay.ts
packages/core/src/core/scene/statedFields.ts

<!-- done: 10 findings, files read: 12 -->
