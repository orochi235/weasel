## Dropped editing sessions leave weak-reference wrappers in the host
- where: packages/core/src/core/scene/sessionHost.ts:107 (open)
- scenario: Repeatedly create and discard temporary editing sessions over a long-lived document without editing it or polling its touched-ids feed. The session states can be collected, but the host's Set keeps every WeakRef wrapper until each runs. Opening more sessions on its own never reclaims the dead entries.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: weak-reference cleanup only during traversal
- confidence: sure

## Undoing an add can leave an untracked dependent pointing at a removed node
- where: packages/core/src/core/scene/staleReplay.ts:81 (stale)
- scenario: Record adding A, then use an untracked edit to add B with a derivation that depends on A. Undo removes A because it has no children, leaving B without its input. Redoing a removal already guards this conflict. A new dependent added after the recorded insertion needs that protection, while a dependency on A that predated its insertion can return to its original unresolved state.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/treeEdits.ts, packages/core/src/core/scene/kitOps.ts
- size: design
- cause: inverse add ignores newly introduced dependents
- confidence: sure

## Reusing a node ID in the same batch carries its old view state to the replacement
- where: packages/core/src/core/scene/sessionHost.ts:82 (forgetGone)
- scenario: Scroll a group and preview its pose, then remove it and add a different group with the same explicit ID in one batch. Cleanup sees that the ID exists at settlement and preserves the deleted group's scroll and preview. The replacement should start with its own view state.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/scene.ts, packages/core/src/core/scene/kitOps.ts
- size: design
- cause: removal cleanup keyed solely by ID existence
- confidence: sure

## Wrapping a class-based pose adapter drops its methods
- where: packages/core/src/core/scene/scrollOffsets.ts:125 (viewPoseAdapter)
- scenario: Pass an adapter with ordinary class methods getPose and getParent to viewPoseAdapter with a scroll-capable scene. The returned spread has no inherited methods, even with an empty scroll store. composeWorldPose then throws when it calls them. The wrapped adapter should retain its pose and parent lookups.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: object spread used to wrap a structural interface
- confidence: sure

## Scroll offsets exposed by getters lose their coordinates when stored
- where: packages/core/src/core/scene/scrollOffsets.ts:62 (createScrollOffsets.set)
- scenario: Pass a class value with x and y prototype getters returning 15 and 5. set validates the finite coordinates, then spreads only the instance's own enumerable properties. The stored offset lacks x and y, so the default rectangular scroll composition produces NaN positions instead of moving the child by the given offset.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: spread omits inherited axis getters
- confidence: sure

## Reloading history can undo an add that was skipped on redo
- where: packages/core/src/core/scene/staleReplay.ts:40 (createStaleReplay)
- scenario: Add A, undo it, then add a replacement A through an untracked edit. Redo correctly skips the collision. Save the document and history as JSON and restore them. Undo now deletes the replacement A, whereas undo in the original scene would leave it in place.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/opTable.ts, packages/history/src/serialized.ts, packages/history/src/restore.ts
- size: design
- cause: inverse skip state only exists in a payload-identity WeakMap
- confidence: sure

## Sparse snapshot arrays bypass shape validation
- where: packages/core/src/core/scene/snapshotShape.ts:49 (assertSnapshotShape)
- scenario: Assemble a version 3 snapshot in JavaScript with nodes equal to new Array(1), for example after reserving slots for imported nodes and leaving one unfilled. forEach skips the hole and currentSpecs preserves it. The loader then fails when it reads the missing spec instead of returning a SnapshotShapeError identifying the missing node. The same check skips holes in systemLayers.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: forEach skips absent array elements
- confidence: sure

## A coalesced layer edit can redo after its undo was skipped
- where: packages/core/src/core/scene/staleReplay.ts:141 (skips)
- scenario: With coalescing enabled, set a root node's layer from L1 to L2 and then to L3 within the window. In an untracked edit put it on L4 and remove the now-empty user layer L1. Undo skips the transition back to the missing L1. Redo uses the last payload, which has no skip marker, and moves the node from L4 to L3. It should leave the untracked placement intact after a skipped undo.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/opTable.ts, packages/history/src/walk.ts
- size: design
- cause: coalesced halves carry different payload identities
- confidence: sure

## Undoing a recorded insertion can delete a replacement with the same ID
- where: packages/core/src/core/scene/staleReplay.ts:81 (stale)
- scenario: Record adding A and then remove it and insert a different node with ID A in an untracked edit. Undo treats the live childless replacement as the original and removes it. The original insertion is stale and stepping past it should preserve the replacement, as redo already does when it encounters an occupied ID.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/kitOps.ts, packages/core/src/core/scene/opTable.ts
- size: design
- cause: inverse add matches by reusable ID alone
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

<!-- done: 9 findings, files read: 12 -->
