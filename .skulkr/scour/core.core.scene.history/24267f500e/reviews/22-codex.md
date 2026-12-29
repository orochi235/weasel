## A document-value edit through an editing session records the default selection
- where: packages/core/src/core/scene/editingSession.ts:244 (createEditingSession)
- scenario: Select A on the document and B in a second editing session, then call session.doc.set('app:theme', 'dark') directly. The inherited doc object calls set outside the session's acting context, so undo through the second session restores A instead of B. Direct edits through that session should capture B, just as session.setPose does.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/readOnlyGate.ts
- size: function
- cause: nested document methods bypass the session wrapper
- confidence: sure

## The built-in group derivation can return a pose missing required fields
- where: packages/core/src/core/scene/kitRegistry.ts:49 (unionOfChildren)
- scenario: Use the supported RectPose & { label: string } pose type and group two rectangles whose poses have labels. The default registered union passes the rectangle-shape check, but unionAabb returns a fresh bare rectangle. Reading the group's derived pose as the declared pose type then gives undefined for label, and a consumer calling pose.label.trim() throws. The type or derivation needs to preserve its promise for extended poses.
- evidence: read
- severity: medium
- size: design
- cause: rectangle shape check cannot justify returning the full pose type
- confidence: sure

## Scene history can be restored underneath an adopted journal
- where: packages/core/src/core/scene/historyFacade.ts:187 (restoreHistory)
- scenario: Use the external-journal setup in packages/core/src/core/scene/scene.journal.test.ts, install it with setActiveJournalAccessor, and make a scene edit into it. A same-form restore of the scene's history succeeds while the adopted journal is active. The ruled refusal does apply to journals opened on the engine, but engine.restore cannot see this journal, which scene.history.openJournals reports and scene.undo would step. The journal remains open over a replaced stack. Scene restore should refuse through the same scene-wide journal tracking as loadState.
- evidence: read
- severity: medium
- size: line
- cause: restore relies on the engine's narrower journal tracking
- confidence: sure

## Releasing a branch limit can leave scene subscribers with an evicted branch
- where: packages/core/src/core/scene/historyFacade.ts:218 (deferBranchLimit)
- scenario: In a branching scene with a one-branch limit, defer the limit, create a second kept future at the same fork, and then release it. A subscriber reading branches after the last edit sees both futures. Release evicts the older future without a scene notification, leaving that subscriber displaying a branch that now throws on switchBranch.
- evidence: read
- severity: medium
- fix: packages/history/src/history.ts, packages/history/src/forks.ts
- size: function
- cause: deferred branch eviction bypasses version and notification
- confidence: sure

## An effective path cannot use its own document path through documentDepOf
- where: packages/core/src/core/scene/effectivePose.ts:292 (SceneDep.path)
- scenario: A path derivation reads an anchor and, while the anchor's shown pose differs from its document pose, uses documentDepOf(scene, itsOwnId).path as the drag baseline. The document invocation would see the stored anchor and compute the baseline directly. Instead the inner call immediately returns null because both readings check the same scene-and-id recursion guard. Reading through derivedDepOf(documentOf(scene), itsOwnId) works in the same callback because that entry point supplies a different source object.
- evidence: read
- severity: low
- size: function
- cause: the path recursion guard shares a scope across document and effective readings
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
