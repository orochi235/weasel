## A queued mouse sample can publish after stylus-only mode is enabled
- where: packages/core/src/core/stylus/usePointerStylus.ts:108 (listen)
- scenario: With the default throttle and stylusOnly false, two mouse moves in one frame queue a trailing sample. The parent switches stylusOnly to true before the timer fires. The same listener stays attached, and its timer publishes the mouse sample without checking the current filter. The option promises pen-only updates while enabled.
- evidence: read
- severity: low
- fix:
- size: line
- cause: trailing commit bypasses the live pointer filter
- confidence: sure

## One pointer leaving clears hover while another pointer remains
- where: packages/core/src/core/stylus/usePointerStylus.ts:118 (listen)
- scenario: On a pen-equipped computer with the default options, put the mouse cursor over the target, then bring a pen into the target and take it away. The pen's pointerleave turns hovering false even though the mouse is still over the target. Moving that mouse within the target preserves the false flag until another enter.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hover is tracked without pointer identity
- confidence: sure

## Revisiting a cell can leave its nodes owned by a cell that is leaving
- where: packages/core/src/core/stream/streamScene.ts:116 (streamScene)
- scenario: Use the cross-cell parent and child setup in streamScene.test.ts. Load cells 0 and 1, then pan to cell 1 so cell 0 is evicted and its group transfers to cell 1. Return to cell 0. Its reload skips the existing group and records an empty payload. When cell 1 is evicted, it takes the group with it, even though cell 0 is held and visible. That cell cannot reload the group until it is evicted again.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: transferring a node loses its original cell ownership
- confidence: sure

## Redo can lose the streamed parent of a recorded insertion
- where: packages/core/src/core/stream/streamScene.ts:102 (streamScene)
- scenario: Insert a new document child into a streamed group, undo the insertion, then pan far enough to evict the group before redoing. The edit pass does not retain the group for the insertion and eviction sees an empty group. Redo needs that group to insert the child at its recorded parent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: adoption ignores references from recorded additions
- confidence: sure

## Redo can lose a streamed reparent destination
- where: packages/core/src/core/stream/streamScene.ts:98 (streamScene)
- scenario: Move a streamed child from one group into another streamed group, undo, then evict both groups' cells before redoing. Adoption follows the child's load-time parent and leaves the destination unprotected. Eviction can remove the now-empty destination and redo needs it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: adoption follows load-time relationships only
- confidence: sure

## Stream subscribers miss node count changes when edits adopt nodes
- where: packages/core/src/core/stream/streamScene.ts:102 (streamScene)
- scenario: Subscribe to stream.stats(), let a one-node cell land, then move that node through scene.setPose while leaving the view stationary. The edit pass removes the node from streamed, so stats().nodes drops from one to zero. No tile event fires and the subscriber keeps showing one until the next stream event.
- evidence: read
- severity: low
- fix:
- size: function
- cause: node adoption mutates stats outside the notification path
- confidence: sure

## Selection wrappers change the receiver of caller-supplied methods
- where: packages/core/src/core/selection/legalSelection.ts:56 (legalSelection)
- scenario: Pass SceneCanvas a SelectionApi class instance whose remove, clear, or intentOf reads a private field. The legal wrapper copies those methods directly, so invoking them through the wrapper throws because the receiver is the wrapper. The read-only wrapper makes the same mistake for get, contains, and intentOf when wrapping a method-based API.
- evidence: read
- severity: medium
- fix: packages/core/src/core/selection/readOnlySelection.ts
- size: function
- cause: copying methods without forwarding their receiver
- confidence: sure

## Adding a descendant publishes an illegal intermediate selection
- where: packages/core/src/core/selection/legalSelection.ts:53 (legalSelection)
- scenario: Use an external multiple-selection store with a group selected and call the canvas selection's add with the group's child. The child is legal by itself, so api.add first publishes the group and child together to the external store's subscribers. settle then publishes the group alone. The same gap affects toggle and range clicks, and subscribers can act on the intermediate selection.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: validating a composed selection after publishing it
- confidence: sure

## A refused edit permanently adopts streamed nodes
- where: packages/core/src/core/stream/streamScene.ts:102 (streamScene)
- scenario: Register a later edit pass that rejects a move, as in editPass.test.ts, and try moving a streamed node. The stream pass adopts it before the later pass throws. The scene rolls back the pose and records no history, yet the node remains adopted and survives both eviction and disposal.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: adoption happens before the transaction commits
- confidence: sure

## Normalizing a range click can reset its range anchor
- where: packages/core/src/core/selection/legalSelection.ts:69 (legalSelection)
- scenario: With a custom range order A, child of A, B, C and a selection created by editing's selection factory over an external store, click A and Shift-click B. The underlying API anchors the range at A and remembers its written array. Settling drops the child by rewriting that array. The next Shift-click on C starts from B because the remembered array no longer matches. It should still start from A.
- evidence: read
- severity: medium
- fix: packages/editing/src/selection/useSelection.ts
- size: design
- cause: post-click normalization invalidates the anchor's selection reference
- confidence: sure

## A scene's paired history can be rejected after JSON key reordering
- where: packages/core/src/core/persistence/sceneDocument.ts:73 (sceneFingerprint)
- scenario: Save a document envelope in a JSON storage layer that sorts object keys, with a node whose data was inserted as `{ z: 1, a: 2 }`. Reload yields `{ a: 2, z: 1 }` with the same content. The saved fingerprint string still reflects the original key order, so the paired history is rejected as mismatched.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: state fingerprint depends on object key insertion order
- confidence: sure

## Cross-realm maps and sets serialize as empty objects
- where: packages/core/src/core/stableStringify.ts:34 (stableStringify)
- scenario: Compare configurations holding a Map obtained directly from a same-origin iframe or popout. Its constructor is from that realm, so instanceof Map fails. A map with one entry and a map with a different entry both stringify as an empty object instead of producing different entry tags.
- evidence: read
- severity: low
- fix:
- size: function
- cause: collection detection relies on local constructors
- confidence: sure

## Batch dispatch can call a typed adapter without its required label
- where: packages/core/src/core/applyOps.ts:27 (dispatchApplyBatch)
- scenario: A MoveAdapter implements its declared applyOps(ops, label: string) and trims the label before storing its history entry. A consumer can call dispatchApplyBatch(adapter, ops) with that typed adapter. The dispatcher calls the method with undefined and the adapter throws before applying the ops.
- evidence: read
- severity: low
- fix:
- size: design
- cause: the dispatcher erases the adapter's required parameter
- confidence: sure

## Snapshot round trips turn bigint typed arrays into plain records
- where: packages/core/src/core/persistence/codec.ts:62 (snapshotReplacer)
- scenario: Store 64-bit timestamps as a BigInt64Array in node data and save using the documented snapshot codec, which promises to tag each typed array. Geom's tag table excludes bigint arrays, so the recursive JSON copier emits an object with numeric keys. Loading yields a record without the array's type, length, or buffer.
- evidence: read
- severity: low
- fix: packages/geom/src/typedArrayJson.ts
- size: design
- cause: the tag table handles only number-backed typed arrays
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
