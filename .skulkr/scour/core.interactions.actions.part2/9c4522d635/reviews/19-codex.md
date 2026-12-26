## A previewed child survives the preview removal of its parent
- where: packages/core/src/interactions/actions/resolvePreviews.ts:146 (resolvePreviews)
- scenario: One source previews a mark inside a group and another source previews deleting the group. The group disappears, but the mark is emitted as a preview root because only its own id is tested for removal. The deletion should hide the whole subtree.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: removal filtering checks the node but misses its ancestors
- confidence: sure

## An empty behavior commit is reported as a document write
- where: packages/core/src/interactions/actions/runLifecycle.ts:102 (commitRunOps)
- scenario: A resize constraint returns an empty array from onEnd to claim the release without writing ops. The transient path executes zero ops and returns true, so onRunEnd receives true. The scene path also accepts the empty batch and reports success. The behavior should still prevent the default resize, and onRunEnd should report false because nothing was written. The same error occurs when a follower reduces a nonempty batch to an empty one.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: finished batch checked for null only
- confidence: sure

## A parallax drag can shift its first trail sample after the press
- where: packages/core/src/interactions/actions/planeInput.ts:234 (livePlane)
- scenario: Start a pencil drag on a parallax layer, then change the camera position before its next pointer event. The dispatcher supplies the original press as the first trail sample on the move, since the press context has no points. The wrapper maps that sample with the new camera, even though drag.start uses the press map. The stroke starts at a different plane point from the press.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: first trail sample uses the first move's map
- confidence: sure

## Parallax drag trail conversion copies the accumulated trail on every move
- where: packages/core/src/interactions/actions/planeInput.ts:262 (trailCarrier)
- scenario: Hold a move drag over a parallax scene for thousands of pointer samples. Even though move only needs the latest position, the wrapper allocates and copies the full trail per event. The total copying grows quadratically over the gesture. Routing already supplies a live trail on move and takes a snapshot at end specifically to avoid this cost.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: unconditional full trail snapshot
- confidence: sure

## A follower still reads a deleted node's previewed pose
- where: packages/core/src/interactions/actions/transformFinish.ts:133 (previewFollowers)
- scenario: A transform poses a node and an early follower returns a removal for that node. A later follower that lays out neighbors using the frame still sees the deleted node's moved pose. The preview pipeline deletes the node from the accumulated data and pins but leaves it in the pose input sent to later followers, so those followers can draw changes based on geometry the commit deletes.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: deletion skips the accumulated pose map
- confidence: sure

## Operand duplicates can fold a one-copy move into a multi-copy repeat
- where: packages/core/src/interactions/actions/transform-again/memory.ts:45 (sameMembers)
- scenario: Duplicate two nodes into A and B using a host-provided operand list, then set the list to [A, A] and drag A. Move deduplicates the ids it translates, but records the raw operands as its subject. The membership check accepts [A, A] as the same subject as [A, B], so Transform Again remembers a duplicate and incorrectly folds the one-copy displacement into the duplication offset. The latest repeat should be a translate.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: membership check uses raw length and only one direction
- confidence: sure

## The anchor-edit test dep changes selection on a refused edit
- where: packages/core/src/interactions/actions/testUtils.ts:76 (makeEditAnchorsDep)
- scenario: Supply an applyEdit stub that returns false to model a refused edit, then run an anchor command that passes the indices it would select on success. The wrapper discards the false and selects those indices anyway. For example, commitAnchorEdit tests the return to detect refusal and would incorrectly report success with this fixture.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: discarded applyEdit result
- confidence: sure

## A connector used as an alignment reference moves with its endpoint
- where: packages/core/src/interactions/actions/spatialReference.ts:72 (movesKey)
- scenario: In a diagram, use a derived connector as the key object for Align and include one of its endpoint nodes among the operands. The canvas measures the key from its drawn path. movesKey checks the key's pose sources, so it lets the endpoint move even though the path derives from that endpoint. The reference box changes during the edit and the aligned result can miss the reference's new edge.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: key movement tracks pose derivation but omits path derivation
- confidence: sure

## Action-set registration leaks earlier registrations when a later action is rejected
- where: packages/core/src/interactions/actions/useActionSet.ts:122 (useActionSet)
- scenario: Mount a typed action set with a valid action followed by one with a reserved string id or an owner-channel default binding. The registry rejects the latter during the effect. The former has already registered, but React never gets the cleanup because the effect threw before returning it. If an error boundary recovers while the provider remains mounted, the first action is still registered.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: partial registration has no rollback
- confidence: sure

## Nudging a large selection can exceed the JavaScript argument limit
- where: packages/core/src/interactions/actions/moveNodes.ts:151 (moveEachOps)
- scenario: Select all in a large imported drawing with more independent marks than the runtime's argument limit, then nudge. The operation builds one pose op per mark and spreads the entire array into one push call. The runtime throws before the nudge can commit, even though the scene and individual poses are valid.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: unbounded op array spread into a function call
- confidence: sure

## Files read

packages/core/src/interactions/actions/moveNodes.ts
packages/core/src/interactions/actions/moveOptions.ts
packages/core/src/interactions/actions/notices.ts
packages/core/src/interactions/actions/operands.ts
packages/core/src/interactions/actions/pathCommands/pathNodes.ts
packages/core/src/interactions/actions/pathGestureTags.ts
packages/core/src/interactions/actions/pbt.fixture.ts
packages/core/src/interactions/actions/pbtScene.fixture.ts
packages/core/src/interactions/actions/planeInput.ts
packages/core/src/interactions/actions/pointerState.ts
packages/core/src/interactions/actions/poseDescriptorDep.ts
packages/core/src/interactions/actions/poseFrame.ts
packages/core/src/interactions/actions/regionSelectDeps.ts
packages/core/src/interactions/actions/resizeOptions.ts
packages/core/src/interactions/actions/resolveOverlays.ts
packages/core/src/interactions/actions/resolvePreviews.ts
packages/core/src/interactions/actions/rotateOptions.ts
packages/core/src/interactions/actions/runLifecycle.ts
packages/core/src/interactions/actions/selectionSubtree.ts
packages/core/src/interactions/actions/settleWithinRounding.ts
packages/core/src/interactions/actions/snapDep.ts
packages/core/src/interactions/actions/spatialReference.ts
packages/core/src/interactions/actions/testUtils.ts
packages/core/src/interactions/actions/transform-again/memory.ts
packages/core/src/interactions/actions/transformFinish.ts
packages/core/src/interactions/actions/useActionSet.ts
packages/core/src/interactions/actions/useNotices.ts

<!-- done: 10 findings, files read: 27 -->
