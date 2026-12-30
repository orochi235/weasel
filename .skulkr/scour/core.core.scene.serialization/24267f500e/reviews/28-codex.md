## An id reused from a removal subscriber inherits the deleted node's scroll and previews
- where: packages/core/src/core/scene/sessionHost.ts:98 (forgetGone)
- scenario: Scroll a group and subscribe to scene changes. In the subscriber for removing that group, add a new group with its id when the subscriber sees that the old group is absent. The removal and the add are separate edits, but the notifier runs the removal's subscribers before its settled callbacks. The cleanup then sees the new group and retains the old group's view state. Same-edit replacement is intentionally different. Here the removal already landed and the subscriber observed the id absent.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/notifier.ts
- size: design
- cause: membership checked after running reentrant subscribers
- confidence: sure

## One batch sends repeated scroll and preview notices for the same final state
- where: packages/core/src/core/scene/sessionHost.ts:64 (createSessionState)
- scenario: In a scene batch, set a container's scroll offset twice to different values. Both writes pass the same scroll emitter to the settled scheduler, which deduplicates by callback identity. The session creates a fresh wrapper on each call, so the listener is called twice after the batch and sees the second offset both times. The same wrapper defeats deduplication for previews and for repeated selection writes through an editing session inside a batch.
- evidence: read
- severity: low
- size: function
- cause: fresh callback wrapper defeats settled deduplication
- confidence: sure

## A nameless system layer can accept and silently discard a name
- where: packages/core/src/core/scene/serializedTypes.ts:12 (SerializedLayer)
- scenario: An importer building a typed saved scene can supply a layer with `kind: 'system', name: 'Measurements'`, or omit the kind and supply the name. The documented system-layer variant has no display name. Both inputs typecheck, pass layer shape validation and load without the supplied name. The snapshot type should constrain name to the user-layer variant.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/snapshotShape.ts
- size: design
- cause: layer kinds share a name field
- confidence: sure

## A failed redo consumes the skip marker needed by a retry
- where: packages/core/src/core/scene/staleReplay.ts:115 (skips)
- scenario: Batch a pose edit on A followed by a registered op whose apply can be configured to throw on replay. Remove A untracked, then undo the batch successfully, skipping the pose edit. Add another node under A's id untracked. Redo while the registered op throws. The inverse skip clears the pose op's marker before the throw, and the applied log has no entry restoring that marker because the pose op returned noop. Retry redo with the registered op succeeding. This time the pose edit runs on the replacement A, even though it inverts the same skipped undo.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneRecording.ts, packages/core/src/core/scene/opTable.ts
- size: design
- cause: replay skip memory changes outside rollback
- confidence: sure

## Removing a group leaves its own children version unchanged
- where: packages/core/src/core/scene/sceneTouches.ts:99 (noteOp)
- scenario: Cache `scene.childrenOf(group)` against `scene.childrenVersion(group)` for a group containing one mark. Remove the group. The journal records the removed nodes as content and the root list as changed. It records no child-list touch for the group itself. The version catch-up ignores absent nodes in content, so the group's version remains equal even though `childrenOf(group)` now returns an empty list.
- evidence: read
- severity: low
- size: function
- cause: subtree removals journal only the detached roots' parents
- confidence: sure

## A user-only layer stack can save a scene that cannot be reopened
- where: packages/core/src/core/scene/snapshotShape.ts:40 (assertSnapshotShape)
- scenario: Load a typed snapshot with a single empty user layer called Notes. The loader accepts it and exposes a working `removeLayer('notes')`. Removing the layer produces a scene whose `toJSON()` has an empty layer stack. Reloading that save throws because scene construction requires at least one layer. Require a system layer at load time or keep the last layer when accepting user-only stacks.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/scene.ts, packages/core/src/core/scene/layerStack.ts
- size: design
- cause: snapshot loading accepts a stack with no permanent layer
- confidence: sure

## Replaying a pose or page edit can leave page structure tilted
- where: packages/core/src/core/scene/staleReplay.ts:103 (misfit)
- scenario: Set an upright root group's `pageRun` to `{}`, undo, and then rotate the ordinary group in an untracked edit. Redo sees that the id exists and reinstalls the page-run declaration on the rotated pose. The equivalent live `setPageRun` refuses this state. The reverse order also breaks the invariant: undo an ordinary group's recorded rotation, mark it as a page run untracked, then redo the rotation. Saving and loading the resulting scene drops the tilt and can move its children.
- evidence: read
- severity: medium
- size: function
- cause: replay checks existence without checking the resulting page pose
- confidence: sure

## Undo can delete a replacement user layer with the same id
- where: packages/core/src/core/scene/staleReplay.ts:96 (misfit)
- scenario: Add a user layer named Draft, remove it untracked, and add a new empty user layer named Notes with that id in a separate untracked edit. Undo the original add. The check finds an empty user layer by id and deletes Notes. The original add's layer is already gone, so undo should leave the replacement in place, as it does for a replaced node when undoing its add.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/opMemory.ts, packages/core/src/core/scene/layerOps.ts
- size: design
- cause: layer add and removal replay have no identity check
- confidence: likely

## Scrolled containers sharing one pose object invalidate each other's memo
- where: packages/core/src/core/scene/scrollOffsets.ts:90 (memoScroll)
- scenario: Create two root groups from one rectangle pose object, as scene fixtures do with a shared pose constant, and scroll both. Each group has its own offset object. Alternating between those groups in successive view walks continually replaces the sole cache entry for their shared frame. Even with both offsets unchanged, each group's composed child poses lose the identity that paint memoization depends on.
- evidence: read
- severity: low
- size: function
- cause: cache keeps one offset per shared frame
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
packages/core/src/core/scene/specShape.ts
packages/core/src/core/scene/stackIndex.ts
packages/core/src/core/scene/staleReplay.ts
packages/core/src/core/scene/statedFields.ts

<!-- done: 9 findings, files read: 13 -->
