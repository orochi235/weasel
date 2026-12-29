## A dependency's derived path omits the node's own turn
- where: packages/core/src/core/scene/effectivePose.ts:291 (SceneDep.path)
- scenario: Give a root mark a derived horizontal line and a quarter-turn pose. The canvas draws the line through the mark's own rotation. A second derivation that reads this mark's path gets the raw horizontal line from resolveDerivedPath, so its geometry can miss the ink it depends on. The same getter already applies the pose's turn when the line comes from a path override.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/effectivePose.ts
- size: function
- cause: missing own-pose frame on the derived-path branch
- confidence: sure

## The built-in envelope drops required fields from extended rect poses
- where: packages/core/src/core/scene/kitRegistry.ts:47 (unionOfChildren)
- scenario: Use the supported RectPose extension with a required label from foldsRigidly.typetest.ts, and give a group the built-in union derivation. Its children pass the rect check, but unionAabb returns only the bounds. The resulting TPose has no label, so a consumer reading the group's effective pose and calling label.toUpperCase() throws.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/kitRegistry.ts
- size: function
- cause: cast of plain bounds to the full pose subtype
- confidence: sure

## The frame fixture's pose assertion accepts mismatched affine transforms
- where: packages/core/src/core/scene/frameFixture.ts:94 (expectSamePose)
- scenario: Compare a sheared RectPose against an upright pose with the same box and rotation. The assertion passes even though their painted corners differ, so a frame or clipboard round-trip test using this helper cannot catch a lost shear.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/frameFixture.ts
- size: function
- cause: transform omitted from pose comparison
- confidence: sure

## History restore misses journals supplied by the active-journal accessor
- where: packages/core/src/core/scene/historyFacade.ts:177 (methods.restoreHistory)
- scenario: Use the separate-history journal setup in scene.journal.test.ts, make a scene edit into that journal, and restore a current-form snapshot paired with the scene's current state. The engine's existing restore guard only checks journals opened on its own history, so it allows this restore. The accessor's journal still holds the edit and can undo it from under the restored head. Restore should refuse while that tracked journal is unclosed, as loadState does.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/historyFacade.ts
- size: function
- cause: restore relies on an engine-local journal guard
- confidence: sure

## Restore observers can mint an ID before its reservation is installed
- where: packages/core/src/core/scene/historyFacade.ts:189 (methods.restoreHistory)
- scenario: Restore a history that can bring back a removed node n1 while a restarted generateId sequence starts at n1. A history observer reacting to the restore by adding a node runs from the engine's restore notification before restored.read() refreshes the reserved IDs, so the add gets n1. Undo of the old removal can then skip restoration of the original node because the ID is occupied. Observers should see the restored reservations as soon as they can act on the restored history.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/historyFacade.ts, packages/core/src/core/scene/sceneRecording.ts
- size: function
- cause: restore publishes the stack before updating ID reservations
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
<!-- done: 5 findings, files read: 16 -->
