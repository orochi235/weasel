## Retargeting keeps the caller's dependency array live in the node and history
- where: packages/core/src/core/scene/fieldEdits.ts:115 (setDependsOn)
- scenario: A connector editor builds a mutable endpoint list `[a, b]`, submits it through the documented `setDependsOn` method, and then reuses its draft array to stage `[a, c]`. The first edit stores the array itself. The connector now reads `c` without an edit, the reverse index still points to `b`, and redo and serialization use the altered list. Even submitting the new endpoints again returns early because the node already holds the same array. The committed targets should stay `[a, b]` until the next edit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: retained mutable dependency list
- confidence: sure

## Restore accepts an open journal supplied by the scene's active-journal accessor
- where: packages/core/src/core/scene/historyFacade.ts:177 (methods.restoreHistory)
- scenario: Open a journal on a separate history and return it from the documented `getActiveJournal` option. Record a scene edit there and try restoring a valid scene-history snapshot. The ruling's refusal applies to journals tracked by the scene's private engine. This journal belongs to another engine, so the restore proceeds beneath its live edits even though the scene treats it as an open journal for editing, undo and history jumps. Restore should refuse while it is open.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: restore checks only engine-owned journals
- confidence: sure

## Restore listeners can mint an ID that the newly restored redo stack needs
- where: packages/core/src/core/scene/historyFacade.ts:187 (methods.restoreHistory)
- scenario: Load an empty head state paired with history whose redo stack can add `n1`, and use a restarted sequential ID generator beginning at `n1`. A `history.observe` listener responding to the restore can call the public `scene.mintId()` to reserve an ID for a draft. The raw engine has installed the redo stack and emits the restore step before the facade refreshes its restored-ID set. The listener receives `n1`, which should already be reserved for the node redo would bring back.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneRecording.ts
- size: function
- cause: restore callbacks precede the restored-ID update
- confidence: sure

## The built-in group envelope drops required fields of rectangular pose types
- where: packages/core/src/core/scene/kitRegistry.ts:34 (unionOfChildren)
- scenario: Use a rectangular pose with a required `label: string`, the extension shape demonstrated by `foldsRigidly.typetest.ts`, and give a group and its child such poses. Install the documented built-in envelope derivation on the group. The child passes the box check, but the AABB result contains only the four geometry fields. The group's effective pose is typed as having a label, so a consumer reading that label gets undefined. The union needs to preserve the group's authored extension fields or require an appropriate derivation for that pose type.
- evidence: read
- severity: low
- fix:
- size: design
- cause: AABB cast to the full pose type
- confidence: sure

## Persisted redo turns an envelope with an unregistered derivation into a frame
- where: packages/core/src/core/scene/kitOps.ts:226 (registerAdd)
- scenario: Add an envelope at x=100 with `dependsOn: 'children'` and an inline derivePose, then add a child at x=20 in their shared frame. Undo both additions, save and restore that redo history, and redo both. The serialized add contains a null derive-pose key. restoreFn returns before installing the envelope stand-in for a null key, so the child now draws at x=120. The ruling for replay with a missing envelope derivation preserves the child at x=20. The same null-key path is reachable when a persisted removal is undone.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/nodeFnFields.ts
- size: function
- cause: missing-key fallback excludes unregistered functions
- confidence: sure

## Dependencies sharing a singular frame are handed local coordinates instead of world coordinates
- where: packages/core/src/core/scene/effectivePose.ts:207 (depsAsRead)
- scenario: Put two sibling marks under a frame translated to x=100 and flattened horizontally by an affine transform. Give one an explicit dependency on the other. The documented singular-frame rule says that the dependency is handed in world coordinates, but depFrameRebase sees equal parent frames and returns null before inspecting the frame. A derivation observing the dependency's pose or override path gets the sibling's local coordinates. Moving the dependency to a different parent takes the world fallback for the same singular reader.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/depFrame.ts
- size: function
- cause: same-frame shortcut precedes singularity handling
- confidence: sure

## Files read

packages/core/src/core/scene/editingSession.ts
packages/core/src/core/scene/effectivePose.ts
packages/core/src/core/scene/fieldEdits.ts
packages/core/src/core/scene/foldsRigidly.typetest.ts
packages/core/src/core/scene/fontReads.ts
packages/core/src/core/scene/frameFixture.ts
packages/core/src/core/scene/historyFacade.ts
packages/core/src/core/scene/historyForm.ts
packages/core/src/core/scene/historyIds.ts
packages/core/src/core/scene/index.ts
packages/core/src/core/scene/inheritedPaint.ts
packages/core/src/core/scene/insertLayer.ts
packages/core/src/core/scene/keptWorldPoses.ts
packages/core/src/core/scene/kitOps.ts
packages/core/src/core/scene/kitRegistry.ts
packages/core/src/core/scene/layerOps.ts

<!-- done: 6 findings, files read: 16 -->
