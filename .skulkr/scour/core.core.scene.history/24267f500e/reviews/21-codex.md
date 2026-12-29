## The default group envelope returns a pose missing required custom fields
- where: packages/core/src/core/scene/kitRegistry.ts:49 (unionOfChildren)
- scenario: Create a scene with a rectangular pose extended by a required label, which foldsRigidly.typetest.ts explicitly accepts, and derive a group's pose with the built-in union. The rectangular check accepts the children and unionAabb builds only box coordinates. A reader of the group's effective pose receives undefined for the label despite its declared string type.
- evidence: read
- severity: medium
- size: design
- cause: the rectangular shape check does not establish the generic return type
- confidence: sure

## Restoring scene history bypasses the open-journal guard for an external journal
- where: packages/core/src/core/scene/historyFacade.ts:177 (restoreHistory)
- scenario: Install an accessor returning a journal opened by a separate History, make a scene edit into it, then restore a current-form snapshot while the journal is still open. The scene facade recognizes that journal for undo and goto, but delegates restore to the backing engine, whose guard sees only journals that engine owns. Restore replaces the underlying stacks while the external journal still holds live edits over them. This external-journal path is where the stated open-journal refusal fails.
- evidence: read
- severity: medium
- size: line
- cause: restore checks the engine's journals but omits the facade's adopted journals
- confidence: sure

## A shown path cannot derive from its own document path
- where: packages/core/src/core/scene/effectivePose.ts:292 (SceneDep.path)
- scenario: A node with a path derivation uses its normal dependencies for the stored data and, when a data preview is set, transforms its own baseline from documentDepOf(scene, node.id)?.path. Reading the shown path marks the node id active in resolveDerivedPath under scene. The nested document read uses the same scope and hits the cycle guard, returning null even though the document derivation would terminate normally.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/derivedPath.ts
- size: function
- cause: the path cycle guard shares an active set across document and effective readings
- confidence: sure

## Batch rollback can strand an external edit whose inverse needs a node created in the batch
- where: packages/core/src/core/scene/historyFacade.ts:213 (history.recordEntry)
- scenario: A batch adds a node and attaches a record to it in an external model. It registers the already-applied attachment with history.recordEntry, whose inverse resolves the node before detaching the record. A subsequent throw rolls back all kit ops before unwinding the registered external op. The node is already gone, so the inverse throws and unwind swallows the error, leaving the attachment behind. Ordinary history undo runs the detachment before removing the node.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/recorder.ts, packages/core/src/core/scene/appliedLog.ts
- size: design
- cause: one rollback pass per op category loses reverse execution order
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

<!-- done: 4 findings, files read: 16 -->
