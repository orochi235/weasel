## The documented op fallback receives the wrong arguments
- where: packages/core/src/core/applyOps.ts:10 (applyOpsTo)
- scenario: A hook author follows the documented `(adapter.applyOps ?? applyOpsTo)` pattern and calls it with the batch and label. With a bare adapter, the fallback treats the batch as the adapter and iterates the label as ops, throwing on `op.apply`. The hook should dispatch the batch successfully for either adapter.
- evidence: read
- severity: low
- fix: none outside the cited file
- size: line
- cause: incompatible fallback signature in the example
- confidence: sure

## A malformed paired history can crash the document open path
- where: packages/core/src/core/persistence/sceneDocument.ts:137 (restorePairedHistory)
- scenario: Open a saved envelope with a valid scene and matching history fingerprint, but with the stored history payload set to {"__raw":null}. decodeSceneDocument keeps the pair because its history is a plain object. restorePairedHistory decodes it to null and throws a TypeError reading form instead of returning a restore status for an unsupported history.
- evidence: read
- severity: low
- fix: none outside the cited file
- size: line
- cause: shape checked before decoding but assumed afterward
- confidence: sure

## Legal selection publishes illegal selections to the underlying store
- where: packages/core/src/core/selection/legalSelection.ts:53 (legalSelection)
- scenario: Give SceneCanvas a multiple-mode selection over an external store. Select a group and then add its child through the legal selection API, or Shift-click a range containing a locked intermediate row. The wrapped API writes the raw result first, so synchronous store subscribers see the redundant child or locked row before a second write removes it. The view promises writes limited to the legal result.
- evidence: read
- severity: medium
- fix: packages/editing/src/selection/useSelection.ts, packages/routing/src/vocabulary.ts
- size: design
- cause: filtering after delegated mutators have published
- confidence: sure

## The fallback viewer selection returns a new empty snapshot every time
- where: packages/core/src/core/selection/viewerSelection.ts:30 (NOTHING)
- scenario: Read the selection for a CanvasView outside a surface. Two reads of current return different arrays even with no selection and no edits. A reader using the selection contract's change-by-reference rule sees a change on every read.
- evidence: read
- severity: low
- fix: none outside the cited file
- size: line
- cause: empty array allocated by every store read
- confidence: sure

## A pen hovering over the target is cleared when another pointer leaves
- where: packages/core/src/core/stylus/usePointerStylus.ts:120 (listen)
- scenario: Use the default options on a pen-and-touch device. Hover a pen over an element, then touch and lift a finger on it while the pen remains in range. The finger's pointerleave sets hovering to false. The pen never left, and moving it inside the element only updates the sample, so hovering stays false until another pointerenter.
- evidence: read
- severity: medium
- fix: none outside the cited file
- size: function
- cause: hover state does not track pointer identity
- confidence: sure

## A queued mouse sample can publish after stylus-only mode is enabled
- where: packages/core/src/core/stylus/usePointerStylus.ts:110 (listen)
- scenario: A mouse move queues a trailing sample at the default maxFps. The caller enables stylusOnly before the timer fires. The delayed commit still publishes the mouse sample because it captured the sample before the option changed and never checks the current filter.
- evidence: read
- severity: low
- fix: none outside the cited file
- size: line
- cause: delayed update uses eligibility from enqueue time
- confidence: sure

## A failed recorded edit permanently adopts streamed nodes
- where: packages/core/src/core/stream/streamScene.ts:102 (streamScene)
- scenario: Register a validation edit pass after creating the stream. Move a streamed node in an edit the validation pass rejects by throwing. The recorder rolls back the edit, but the stream's earlier pass already deleted the node's ownership and saved its id in adopted. Panning away or disposing now leaves it in the scene despite no recorded edit.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/recorder.ts, packages/core/src/core/scene/editPass.ts
- size: design
- cause: irreversible adoption during a rollback-capable edit pass
- confidence: sure

## Redo can lose the streamed parent of a node the user inserted
- where: packages/core/src/core/stream/streamScene.ts:103 (streamScene)
- scenario: Insert a new node into a streamed group, undo the insert, then pan far enough to evict the group's cell. Adoption ignores added nodes and the removal closure can no longer see the undone child. Redo now targets a missing parent, whereas it should restore the child to the group.
- evidence: read
- severity: medium
- fix: none outside the cited file
- size: function
- cause: history references from insertions never pin streamed holders
- confidence: sure

## Redo can lose the streamed destination of a reparent
- where: packages/core/src/core/stream/streamScene.ts:98 (streamScene)
- scenario: Move a streamed child from one group to another streamed group, then undo and pan away from the destination cell. The move adopted the child and its original holder but never the destination. Once the child is back under the old group, eviction drops the new group and redo has no destination.
- evidence: read
- severity: medium
- fix: none outside the cited file
- size: function
- cause: adoption follows only the load-time holder links
- confidence: sure

## A reloaded home cell loses a node when its temporary owning cell drops
- where: packages/core/src/core/stream/streamScene.ts:116 (streamScene)
- scenario: Use the cross-cell group and child arrangement from streamScene.test.ts. Pan until the group cell drops and its group transfers to the child cell. Pan back to the group, letting its cell load while the child cell is still held. The group's spec is skipped because the group already exists, so when the child cell is later evicted the group is removed even though its own cell is held and visible. It stays missing until that cell reloads.
- evidence: read
- severity: medium
- fix: none outside the cited file
- size: function
- cause: reload ignores existing nodes that the stream transferred
- confidence: sure

## An edit from a cell arrival notification can be missed by adoption
- where: packages/core/src/core/stream/streamScene.ts:119 (streamScene)
- scenario: A scene subscriber reacts to a streamed node's first appearance by setting its pose in a recorded edit. The scene's deferred notifier emits before untracked returns, while the new id is still missing from streamed. The adoption pass skips the first edit, then eviction removes the node that undo needs.
- evidence: read
- severity: medium
- fix: none outside the cited file
- size: function
- cause: ownership published after the scene notifies subscribers
- confidence: sure

## Disposing a hook stream before its effect runs still starts the stream
- where: packages/core/src/core/stream/useSceneStream.ts:64 (StreamHandle.dispose)
- scenario: A consumer calls update and then dispose from a layout effect on mount, before the hook's passive effect runs. dispose has no live stream to close and records nothing. attach then creates a stream and replays the view, fetching and adding nodes after the caller stopped it.
- evidence: read
- severity: low
- fix: none outside the cited file
- size: function
- cause: dispose only affects an already-attached stream
- confidence: sure

## Different cyclic values produce the same stable string
- where: packages/core/src/core/stableStringify.ts:24 (stableStringify)
- scenario: Fingerprint a cyclic state with a root whose child points back to the root. Then fingerprint the same-shaped state with the child's link pointing to the child itself. Both links become the same cycle tag. A caller such as labkit's seed comparison, which documents support for a seed holding itself, can treat the changed seed as the saved one.
- evidence: read
- severity: low
- fix: none outside the cited file
- size: function
- cause: cycle marker omits the referenced ancestor
- confidence: sure

## An unlabelled batch can pass undefined to an adapter with a required label
- where: packages/core/src/core/applyOps.ts:27 (dispatchApplyBatch)
- scenario: A custom MoveAdapter implements its declared applyOps(ops, label: string) and calls label.trim() to name the undo entry. A typechecked dispatchApplyBatch(adapter, ops) passes undefined and throws instead of applying the edit. The dispatcher accepts the unlabelled call because the adapter type is unconstrained and the cast makes its label optional.
- evidence: read
- severity: low
- fix: none outside the cited file
- size: design
- cause: cast weakens the adapter's required argument
- confidence: sure

## Files read

packages/core/src/core/adapters/testing/rootsTree.ts
packages/core/src/core/adapters/types.ts
packages/core/src/core/applyOps.ts
packages/core/src/core/device/index.ts
packages/core/src/core/device/targets.ts
packages/core/src/core/device/types.ts
packages/core/src/core/device/useDeviceProfile.ts
packages/core/src/core/device/useTargetBasePx.ts
packages/core/src/core/isPlainObject.ts
packages/core/src/core/modifierState.ts
packages/core/src/core/pbt.fixture.ts
packages/core/src/core/persistence/codec.ts
packages/core/src/core/persistence/pbt.fixture.ts
packages/core/src/core/persistence/sceneDocument.ts
packages/core/src/core/selection/chromeColors.ts
packages/core/src/core/selection/chromeState.ts
packages/core/src/core/selection/legalSelection.ts
packages/core/src/core/selection/readOnlySelection.ts
packages/core/src/core/selection/selectionContract.ts
packages/core/src/core/selection/selectionTarget.ts
packages/core/src/core/selection/usePublishSceneSelection.ts
packages/core/src/core/selection/viewerSelection.ts
packages/core/src/core/shapeKinds.ts
packages/core/src/core/stableStringify.ts
packages/core/src/core/stream/streamScene.ts
packages/core/src/core/stream/useSceneStream.ts
packages/core/src/core/stylus/stylus.ts
packages/core/src/core/stylus/usePointerStylus.ts

<!-- done: 14 findings, files read: 28 -->
