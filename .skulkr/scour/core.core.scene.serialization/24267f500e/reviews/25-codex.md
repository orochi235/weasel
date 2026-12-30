## A replacement added by a removal subscriber inherits the removed node’s view state
- where: packages/core/src/core/scene/sessionHost.ts:98 (createSessionHost, forgetGone)
- scenario: Scroll a container, then remove it while a scene subscriber watches for its absence and adds a different container with the same ID. The subscriber runs after the removal edit commits and before the deferred cleanup. The new add is a separate edit, but its node is already present when forgetGone checks membership, so the old scroll offset survives and shifts the replacement’s children. The same-ID rule for replacement within one edit does not cover this sequence.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/notifier.ts, packages/core/src/core/scene/scene.ts
- size: design
- cause: cleanup checks membership after document subscribers can edit again
- confidence: sure

## A programmatic scroll on a child-derived group is stored but never applied
- where: packages/core/src/core/scene/scrollOffsets.ts:53 (createScrollOffsets, set)
- scenario: Take a group created by the normal grouping operation, which derives its pose from its children, and call scene.scroll.set(groupId, { x: 20, y: 0 }). The store reports the new offset and emits a change, but the pose fold skips the group because it defines no frame, so its children stay put. The wheel action already excludes these groups. The programmatic API should either reject them or apply their scroll.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/sessionHost.ts, packages/core/src/core/scene/composeFrame.ts
- size: design
- cause: scroll storage ignores whether the container defines a frame
- confidence: sure

## Retrying a failed redo can execute the inverse of a skipped reorder
- where: packages/core/src/core/scene/staleReplay.ts:115 (createStaleReplay, skips)
- scenario: Record a batch that reorders a child under P and then runs a registered op whose apply can fail. Move the child to Q untracked and undo the batch. The reorder is skipped. Move the child back to its original slot under P untracked and attempt redo while the second op throws. The redo correctly skips the reorder but consumes its skip marker. The failed step stays on the redo stack and rollback excludes no-ops. Retry after the second op can succeed. The reorder now runs, though it must remain a no-op because its undo never ran.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/opTable.ts, packages/core/src/core/scene/appliedLog.ts
- size: design
- cause: replay skip memory changes outside the atomic edit log
- confidence: sure

## Redo can turn a rotated mark into page structure
- where: packages/core/src/core/scene/staleReplay.ts:102 (createStaleReplay, misfit)
- scenario: Set page info on an upright node, undo the edit, then rotate the ordinary node in an untracked edit. Redo installs the page field directly on the rotated pose. A fresh setPage on that state would refuse it. The same check is missing when a replay writes an old tilted pose to a node that has since acquired page info untracked.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/uprightPages.ts
- size: function
- cause: stale replay only checks node membership for page and pose writes
- confidence: sure

## Reconciliation ignores a pickable option declared through a spec getter
- where: packages/core/src/core/scene/specShape.ts:31 (reconcileShape)
- scenario: Supply class instances implementing AddNodeSpec with a prototype getter for pickable, computed from a constructor option. Initial scene construction reads the getter. Reconcile a spec returning true to one returning false. Both own-property lookups return undefined, so the existing node remains pickable even though a fresh scene from the new spec would make it unpickable.
- evidence: read
- severity: low
- fix:
- size: line
- cause: own-property reads disagree with construction’s public property reads
- confidence: sure

## A snapshot rejects the same parallax point a scene accepts
- where: packages/core/src/core/scene/snapshotShape.ts:82 (isXY)
- scenario: A browser caller reuses its typed system layer configuration with a DOMPoint anchor in a version 3 SavedScene assembled in memory. createScene accepts this configuration and layerStack explicitly normalizes DOMPoint coordinates, but loadScene rejects it because the point lacks an ordinary object prototype. The serialized layer interface inherits the same parallax type as the scene layer configuration.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/serialization.ts
- size: function
- cause: snapshot point validation requires a plain object where scene construction reads coordinates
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

<!-- done: 6 findings, files read: 13 -->
