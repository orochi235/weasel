## Scene history can be restored over an accessor-provided journal
- where: packages/core/src/core/scene/historyFacade.ts:177 (methods.restoreHistory)
- scenario: Install an active journal from another history with setActiveJournalAccessor, as scene.journal.test.ts does. Record edits through that journal, then restore a valid form-4 snapshot. The engine's open-journal check only knows about its own journals, so it replaces the base stacks under the still-open accessor journal. Cancelling that journal can then change the document away from the restored history's head. The rule that restore throws under an open journal does not hold for this supported journal source.
- evidence: read
- severity: medium
- size: line
- cause: restore checks engine journals only
- confidence: sure

## Journal lifecycle listeners inherit the editing session that triggered them
- where: packages/core/src/core/scene/historyFacade.ts:241 (createSceneHistory)
- scenario: With different selections in a scene and an editing session, register scene.history.observeJournal with a callback that makes an edit through the scene, then call session.history.beginJournal. The callback runs synchronously inside the session's actingAs scope, so the callback's edit records the session's selection. A direct scene edit made by a listener should act as the scene's own session, as it does in a history.subscribe callback.
- evidence: read
- severity: medium
- size: function
- cause: journal notifications bypass listener delivery
- confidence: sure

## Restore listeners can mint IDs the restored history can bring back
- where: packages/core/src/core/scene/historyFacade.ts:187 (methods.restoreHistory)
- scenario: Restore a snapshot whose redo can add a currently absent node with the first ID from the new scene's generator. In a history.observe listener for the restore step, use mintId to reserve an ID for a pending insert. The engine publishes the step synchronously before restored.read refreshes the reservations, so the listener receives the ID the redo can still claim. The same mint after restore returns would skip it.
- evidence: read
- severity: medium
- size: function
- cause: restore publishes before synchronizing ID reservations
- confidence: sure

## Accessor journals handed out by a session bypass scene-side op capture
- where: packages/core/src/core/scene/editingSession.ts:127 (actingHistory)
- scenario: Use an active journal from a separate createHistory as the scene's accessor, as scene.journal.test.ts does. Take session.history.activeJournal() and apply an op that calls session.setPose, following the pose-op pattern in recordEntryInBatch.test.ts. The handle wraps the accessor's raw journal with session attribution only. setPose records its own entry into that journal while the outer applyOps also records the original op. One undo can step the outer op while leaving the inner record, and replay of the outer op can record again. The handle should apply and replay through the same scene brackets as a journal returned by session.history.beginJournal.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneJournals.ts, packages/core/src/core/scene/historyFacade.ts
- size: function
- cause: raw accessor journal exposed as a scene journal
- confidence: sure

## An effective path cannot read its own committed path through documentDepOf
- where: packages/core/src/core/scene/effectivePose.ts:297 (SceneDep.path)
- scenario: Give a routed mark a derivePath that, while its endpoint has a preview, uses documentDepOf on the mark itself to get the committed route from which to draw that preview. The committed derivation takes the ordinary route branch because its dependencies have no overrides. Reading documentDepOf with the source scene still passes the same cycle scope as the effective read, so the committed path returns null before it can run. Reading the same dependency with derivedDepOf(documentOf(scene), id) uses a different scope and succeeds, despite the two APIs promising the same reading.
- evidence: read
- severity: low
- size: line
- cause: path cycle guard conflates effective and document readings
- confidence: sure

## The default group envelope drops required fields from rect-shaped poses
- where: packages/core/src/core/scene/kitRegistry.ts:49 (unionOfChildren)
- scenario: Use a scene with the required-transform rect pose admitted by foldsRigidly.typetest.ts, and give a group the built-in UNION_OF_CHILDREN derivation. With even one child, the structural rect check passes and the group resolves to the plain box returned by unionAabb. A renderer reading the group's required transform tuple then gets undefined. The documented fallback for a pose the built-in cannot return safely is the group's authored pose, and the documented extension point for computing its envelope is a registry override.
- evidence: read
- severity: medium
- size: design
- cause: plain envelope asserted as arbitrary scene pose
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
