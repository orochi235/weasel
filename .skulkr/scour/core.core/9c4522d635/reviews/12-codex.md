## A reloaded cell loses ownership of its retained nodes
- where: packages/core/src/core/stream/streamScene.ts:116 (streamScene)
- scenario: Cell A supplies a group and cell B supplies its child. With a one-cell cache, pan from both cells to B, so eviction transfers the group to B. Pan back to A alone. A's reload skips the existing group, and eviction of B removes the group along with its child. A remains loaded and empty even though its group should be visible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reload skips nodes transferred to another cell
- confidence: sure

## Undoing a user insert can expose its streamed parent to eviction
- where: packages/core/src/core/stream/streamScene.ts:103 (streamScene)
- scenario: Add a mark under a streamed group, then undo the insert. Pan away until the group's cell is evicted. The edit pass never adopted the parent for the add, and the undone child is absent from the removal closure. Redo now references a missing parent. The history entry needs the group even while the child is absent.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: adoption misses streamed prerequisites of recorded inserts
- confidence: likely

## An encoded null history throws before it can be classified as stale
- where: packages/core/src/core/persistence/sceneDocument.ts:137 (restorePairedHistory)
- scenario: Open a saved envelope whose history contains the matching scene fingerprint and a history object of { "__raw": null }. The pair passes the object check and decoding yields null. Reading its form throws instead of returning a status that lets the already loaded scene open without the unusable history.
- evidence: read
- severity: low
- fix:
- size: line
- cause: paired shape checked only before decoding
- confidence: sure

## Leaving with one pointer clears hover for another pointer still on the target
- where: packages/core/src/core/stylus/usePointerStylus.ts:120 (listen)
- scenario: On a pen-and-touch display, hover the pen over the target and tap it with a finger using the default options. The finger's pointerleave sets hovering to false while the pen is still over the target. Subsequent pen moves preserve false, so hover only recovers on a new enter.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: one hover flag for all pointer IDs
- confidence: sure

## Legality cleanup resets the anchor during a range selection
- where: packages/core/src/core/selection/legalSelection.ts:68 (legalSelection.applyClick)
- scenario: Pass an external editing selection with order A, B, C, D to the canvas, with B hidden. Click A, Shift-click C, then Shift-click D. The first range writes [A, B, C], then the wrapper writes [A, C]. Editing sees the second array as an external replacement, so the next range starts at C and produces [C, D] instead of keeping A and extending to [A, C, D].
- evidence: read
- severity: medium
- fix: packages/editing/src/selection/useSelection.ts
- size: design
- cause: filtering writes back after the anchor is recorded
- confidence: sure

## Store subscribers see invalid ancestor-child selections
- where: packages/core/src/core/selection/legalSelection.ts:53 (legalSelection.add)
- scenario: Use editing's multiple-selection API over createSelectionStore, select a group and call add with its child ID on the legal view. The child is legal in isolation, so the underlying store synchronously publishes both IDs before the wrapper settles to just the group. An external subscriber can act on the invalid pair even though it is writing through the legal view. Toggle and click can publish an invalid pair the same way.
- evidence: read
- severity: medium
- fix: packages/editing/src/selection/useSelection.ts
- size: design
- cause: filtering runs after the external store publishes
- confidence: sure

## The stream misses edits made when a new node first becomes observable
- where: packages/core/src/core/stream/streamScene.ts:119 (streamScene)
- scenario: A scene subscriber sees the first streamed node arrive and calls setPose on it, for example to apply a user placement queued while the node loaded. The scene flushes subscribers before untracked returns, so the stream's edit pass sees the recorded pose change before the ID goes into streamed. The cell later evicts the edited node and undo loses its target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ownership registered after the scene notifies
- confidence: sure

## A rolled-back edit permanently pins streamed nodes
- where: packages/core/src/core/stream/streamScene.ts:102 (streamScene)
- scenario: Register a later edit pass that rejects a move by throwing. Move a streamed node. The stream pass adopts it before the later pass runs. The scene rolls back the pose and records no undo entry, but the stream's separate bookkeeping stays adopted and leaves the node behind on eviction or disposal.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: irreversible adoption inside a rollback-capable transaction
- confidence: sure

## Streaming stats subscribers miss node adoption
- where: packages/core/src/core/stream/streamScene.ts:102 (streamScene)
- scenario: After a single cell has loaded, display stats().nodes through stream.subscribe. Record a pose edit on one of its nodes. Adoption decreases the count immediately, but only TileStream emits a notification. While the camera stays still, the readout continues to show the old count.
- evidence: read
- severity: low
- fix:
- size: function
- cause: adoption bypasses the stats emitter
- confidence: sure

## A child cell can wait indefinitely after its parent cell finishes loading
- where: packages/core/src/core/stream/streamScene.ts:119 (streamScene)
- scenario: Open a stationary view covering two cells with a group in one and its child in the other, as in the cross-cell nesting test. Give the child cell the faster response. Its add fails because the parent does not exist yet. The parent then lands, but the child's failed tile waits for a new update, so the child stays absent until the camera moves or the caller otherwise issues a redundant update.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: cell completion order doubles as dependency order
- confidence: sure

## A queued mouse sample can still publish after pen-only filtering is enabled
- where: packages/core/src/core/stylus/usePointerStylus.ts:110 (listen)
- scenario: With default throttling, make two mouse moves in quick succession and enable stylusOnly before the trailing move fires. Re-rendering with the new option leaves the same listeners and timer installed. The timer then publishes the queued mouse sample while stylusOnly is true.
- evidence: read
- severity: low
- fix:
- size: line
- cause: filter checked when queuing but never at delivery
- confidence: sure

## Different cycle targets produce the same stable string
- where: packages/core/src/core/stableStringify.ts:25 (stableStringify)
- scenario: Use the documented cycle support with two object graphs shaped like { child: { back: ... } }. Point back to the root in the first graph and to child itself in the second. Both graphs produce the same key because the cycle tag drops the destination, despite representing different relationships.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cycle marker does not identify its ancestor
- confidence: sure

## The documented applyOps fallback passes arguments in the wrong positions
- where: packages/core/src/core/applyOps.ts:10 (applyOpsTo)
- scenario: Follow the documented (adapter.applyOps ?? applyOpsTo) dispatch pattern with an adapter that omits applyOps. Calling the result with (ops, label) supplies the op array as the adapter and the label as the ops argument. The signatures cannot be used interchangeably and the fallback cannot apply the batch as shown.
- evidence: read
- severity: low
- fix:
- size: line
- cause: example treats different call signatures as interchangeable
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

<!-- done: 13 findings, files read: 28 -->
