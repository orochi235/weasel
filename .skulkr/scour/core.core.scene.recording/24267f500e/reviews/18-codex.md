## loadState publishes cleared previews and scroll before the replacement document is installed
- where: packages/core/src/core/scene/scene.ts:287 (loadState)
- scenario: Load a snapshot while a container is scrolled or a node has a pose preview. A subscriber to the scroll or override store runs during clearShown and reads the old document with the newly cleared view state. It can also make a scene edit in that callback, which the subsequent reset silently replaces.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sessionHost.ts, packages/core/src/core/scene/scrollOffsets.ts
- size: function
- cause: view-store notifications precede the document replacement
- confidence: sure

## recordOp accepts payloads unrelated to the handler it will call
- where: packages/core/src/core/scene/sceneRecording.ts:206 (recordOp)
- scenario: Register a rename handler with payload `{ from: string; to: string }`, like the one in scene.historyPersistence.test.ts. Calling `scene.recordOp({ kind: 'app:rename', payload: null })` typechecks and then throws when the rename handler reads `to`. The caller's inferred payload type is independent of the registered kind.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/types.ts, packages/core/src/core/scene/useSceneOptions.ts
- size: design
- cause: registration erases the kind-to-payload association
- confidence: sure

## A failed peer replay can overwrite the recipient's pre-replay pose
- where: packages/core/src/core/scene/sceneReplay.ts:40 (replayOps)
- scenario: A sender batches a move of A from x=0 to x=10 with a move of B. The recipient has A at x=5 and no B. Replaying the first setPose writes 10, and the missing B throws. Both unwind and the applied log take their inverse from the sender's payload, so the recipient ends at x=0 instead of keeping x=5 after the failed replay.
- evidence: read
- severity: high
- fix: packages/core/src/core/scene/sceneRecording.ts, packages/core/src/core/scene/appliedLog.ts, packages/core/src/core/scene/kitOps.ts, packages/core/src/core/scene/staleReplay.ts
- size: design
- cause: peer rollback uses sender before-values
- confidence: sure

## Generated initial IDs can collide with explicit IDs later in the same initial list
- where: packages/core/src/core/scene/scene.ts:213 (buildScene)
- scenario: Construct a scene with a sequential generator starting at n1 and two root specs, an id-less new mark followed by an imported mark explicitly named n1. The first spec gets n1 because only live nodes and restored history are checked. The second throws an ID collision even though the generator could use n2 for the first mark.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/treeEdits.ts
- size: function
- cause: construction does not reserve upcoming explicit IDs
- confidence: sure

## A journal cancel subscriber can write a document change with no undo entry
- where: packages/core/src/core/scene/sceneJournals.ts:97 (wrapJournal.cancel)
- scenario: Subscribe to a journal and write a pose on a different node once the callback sees that the journal has closed. Cancel the journal. The raw journal closes and tells subscribers while the scene is still in engine replay mode. The callback's pose change lands, but undo cannot take it back because that mode suppresses recording.
- evidence: read
- severity: medium
- fix: packages/history/src/journal.ts, packages/core/src/core/scene/sceneRecording.ts
- size: design
- cause: close notifications run inside the replay bracket
- confidence: sure

## Changing the journal accessor mid-batch can record the batch on a different stack
- where: packages/core/src/core/scene/sceneRecording.ts:218 (createSceneRecording)
- scenario: Start a batch with an external mode journal supplied by the active-journal accessor, write a pose, and clear the accessor before returning, as mode host cleanup can do. The recorder resolves the destination only at batch close and pushes to the main history. Canceling the mode then leaves the pose behind, even though the batch started in the mode and its write happened there.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/recorder.ts, packages/core/src/core/scene/outerOps.ts
- size: function
- cause: the batch's destination is resolved after its writes
- confidence: sure

## Files read

packages/core/src/core/scene/registeredOp.ts
packages/core/src/core/scene/renderOrder.ts
packages/core/src/core/scene/renderRank.ts
packages/core/src/core/scene/rigidFoldable.ts
packages/core/src/core/scene/sameValue.ts
packages/core/src/core/scene/scene.ts
packages/core/src/core/scene/sceneChanges.ts
packages/core/src/core/scene/sceneEdits.ts
packages/core/src/core/scene/sceneJournals.ts
packages/core/src/core/scene/sceneMutators.ts
packages/core/src/core/scene/scenePoseAdapter.ts
packages/core/src/core/scene/sceneRecording.ts
packages/core/src/core/scene/sceneRegistry.ts
packages/core/src/core/scene/sceneReplay.ts

<!-- done: 6 findings, files read: 14 -->
