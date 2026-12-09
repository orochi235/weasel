## Scrolled children keep a stale frame after an in-place pose preview edit
- where: packages/core/src/core/scene/scrollOffsets.ts:88 (memoScroll)
- scenario: Set a nonzero scroll offset on a container, show a preview pose, and read a child's world pose. Mutate that same preview pose and call overrides.commit for the container. The override marks the pose object edited, but memoScroll returns the old scrolled frame for the same frame and offset objects, so the children can stay at the old position while the container moves.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/composeFrame.ts
- size: function
- cause: scroll memo omits the in-place pose edit stamp
- confidence: sure

## Scroll offsets with coordinate getters lose their coordinates when stored
- where: packages/core/src/core/scene/scrollOffsets.ts:62 (createScrollOffsets)
- scenario: Pass a DOMPointReadOnly with x = 12 and y = 0 to scroll.set. Its inherited getters pass finite-coordinate validation, but the object spread drops them. The stored offset loses the coordinates, so the view can compute a nonfinite child frame instead of scrolling 12 units.
- evidence: read
- severity: low
- fix:
- size: line
- cause: property spread loses inherited axis getters
- confidence: sure

## Released editing sessions leave an unbounded weak-reference list
- where: packages/core/src/core/scene/sessionHost.ts:107 (createSessionHost.open)
- scenario: Keep one document open and repeatedly create and discard sessions for a read-only document inspector. With no node removals, state loads or changesSince polling, no each call prunes the Set. The session objects can be collected, but the document retains one WeakRef wrapper per session indefinitely.
- evidence: read
- severity: low
- fix:
- size: function
- cause: dead session entries are pruned only during traversal
- confidence: sure

## Sparse snapshot lists pass shape checks and fail during construction
- where: packages/core/src/core/scene/snapshotShape.ts:41 (assertSnapshotShape)
- scenario: Start from a toJSON result, delete a layer or node by array index on an editable copy, and pass it directly to loadScene. Both forEach validators skip holes, and the later mapping preserves them. Construction receives undefined and can throw a TypeError instead of the documented SnapshotShapeError identifying the bad entry.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sparse-array validation skips absent entries
- confidence: sure

## A replacement node inherits the removed node's scroll and preview
- where: packages/core/src/core/scene/sessionHost.ts:82 (forgetGone)
- scenario: Scroll a group or give it a pose preview, then remove it and add a different group with the same explicit id in one scene.batch. At settlement getNode finds the replacement, so cleanup is skipped in every session. The new group can show the old group's preview and scroll even though the old group was successfully removed.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/kitOps.ts
- size: design
- cause: deferred teardown checks id presence instead of committed removal
- confidence: sure

## The view pose adapter drops prototype methods when scrolling is available
- where: packages/core/src/core/scene/scrollOffsets.ts:125 (viewPoseAdapter)
- scenario: Pass an instance of a class implementing getPose and getParent as prototype methods, along with a standard scene that has a scroll store. The returned adapter has neither method because spread copies only own enumerable properties. Composing a world pose with it throws even in an empty scroll store.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: spreading a structural adapter discards prototype behavior
- confidence: sure

## Undoing an add can leave a live node with a missing dependency
- where: packages/core/src/core/scene/staleReplay.ts:81 (stale, kit:add)
- scenario: Record an add of A, then use scene.untracked to make existing B depend on A. A is childless, so undo executes the inverse add and deletes A while B still depends on it. Undo should skip that deletion, just as the redo of a removal skips it when an untracked edit created an outside dependent.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/kitOps.ts
- size: design
- cause: inverse add never distinguishes newly introduced dependents from pre-existing forward references
- confidence: sure

## Redo can apply a move whose undo was skipped
- where: packages/core/src/core/scene/staleReplay.ts:139 (skips)
- scenario: Record a move of A from group G to group H. Untracked, move A to the roots and remove G. Undo skips the move because G no longer exists. Save the scene with its paired history and reopen it. Redo now moves A into H even though undo never moved it out of the roots. The same mismatch can occur without saving when coalesced moves have different base and forward payload objects.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/opTable.ts, packages/history/src/serialized.ts, packages/history/src/restore.ts
- size: design
- cause: inverse skip state is keyed only by transient payload identity
- confidence: sure

## A failed edit clears selections in sessions that did not run it
- where: packages/core/src/core/scene/sessionHost.ts:116 (createSessionHost.narrow)
- scenario: Select a node in a secondary session. In a batch through the default scene, remove that node and then throw. The removal narrows selection in both sessions and rollback restores the node, but the rollback log captured only the acting session's selection. The secondary session permanently loses its selection even though the removal was reverted.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneRecording.ts, packages/core/src/core/scene/appliedLog.ts
- size: design
- cause: document-wide selection mutation has a single-session rollback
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
