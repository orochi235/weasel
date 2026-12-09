# Findings: core.core.scene.part3_1

## A sequential `generateId` throws on insert after reloading a document of more than 1000 nodes
- where: packages/core/src/core/scene/scene.ts:52 (freshIds)
- scenario: a consumer passes a counter generator (`generateId: () => asNodeId(`n${i++}`)`), the case the comment on `freshIds` names ("a generator restarted with the session can mint them again"). They reload a saved document with 1500 nodes whose ids are `n0`…`n1499`, then draw a shape. `freshIds` calls `mint` 1000 times, every id is taken, and it throws `generateId gave 1000 ids the scene already holds`, so the insert fails. The next insert throws again (n1000…n1499 are taken too), and only the third finds `n1500`. The skip should go on until the generator passes every id the scene and its restored history hold. The fixed 1000-try cap only makes sense for a generator that is stuck.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/scene.ts
- size: function
- cause: fixed retry cap smaller than the set of ids it skips
- confidence: sure

## A journal opened from `history.beginJournal` inside an accessor-supplied journal stays "open" forever once that outer journal is canceled
- where: packages/core/src/core/scene/sceneJournals.ts:114 (createSceneJournals.begin / open.close)
- scenario: a scene is built with `getActiveJournal` (or `setActiveJournalAccessor`) returning a raw journal `J` the consumer opened on its own history. `scene.history.beginJournal()` opens child `C` inside `J`. `C` is wrapped and pushed onto `opened`, and its parent recorded is the raw `J`. The consumer then cancels `J` directly. The history engine cancels `C` as part of that (journal.ts `cancel` walks its children), but only a *wrapper's* `commit`/`cancel` calls `open.close`, so `C`'s wrapper is never removed from `opened`. From then on `anyJournalOpen()` is true, so `journalOpen()` is true and every `scene.loadState` throws "cannot loadState while a journal is open", even though no journal is open. `opened` should drop journals that have closed, for example by subscribing to the raw journal's close or by filtering out closed ones when it is read.
- evidence: read (journal.ts:252-262 cancels children through the raw API; sceneJournals.ts:104-107 removes entries only from a wrapper's commit/cancel)
- severity: low
- fix: packages/core/src/core/scene/sceneJournals.ts
- size: function
- cause: open-journal list maintained only via wrapper close paths
- confidence: likely

## A `getPose` for an id the scene no longer holds throws a TypeError instead of failing cleanly
- where: packages/core/src/core/scene/scenePoseAdapter.ts:13 (scenePoseAdapter.getPose); packages/core/src/core/scene/sceneMutators.ts:105 (documentReads.getPose)
- scenario: a gesture or op adapter asks for the pose of a node that was removed while it ran (for example by a remote edit, or by an earlier op in the same batch). `scene.get(id)!` is `undefined`, and `documentPose(scene, undefined)` dereferences it, so the caller gets an opaque `Cannot read properties of undefined` from inside effectivePose. The same adapter's `getParent` and `definesFrame` treat a missing id as harmless (`?? null`, `node === undefined`), so the one adapter answers "missing node" in two ways. `getPose` should either throw a named error or answer the same way the other two do.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/scenePoseAdapter.ts, packages/core/src/core/scene/sceneMutators.ts
- size: line
- cause: non-null assertion on a lookup that can miss
- confidence: likely

## `foldable` blames the wrong cause when a node's parent is missing from the save
- where: packages/core/src/core/scene/rigidFoldable.ts:23 (foldable)
- scenario: a save with no `composition` has a node whose `parent` names an id that is not among the nodes (a hand-edited or truncated save). `poses.get(s.parent)` is `undefined`, `isRect(undefined)` is false, and `foldable` throws "node "<parent>" is in a container, and its pose is not a rect … Pass the composition the scene was made with". The real problem is a dangling parent, which the structural check would have reported, but this message points the user at the composition option. The parent check should skip parents that are absent from `specs`, so the real validation error is the one that surfaces.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/rigidFoldable.ts
- size: line
- cause: absent parent treated as non-rect pose
- confidence: sure

## Files read
packages/core/src/core/scene/renderOrder.ts
packages/core/src/core/scene/renderRank.ts
packages/core/src/core/scene/rigidFoldable.ts
packages/core/src/core/scene/sameValue.ts
packages/core/src/core/scene/scene.ts
packages/core/src/core/scene/sceneChanges.ts
packages/core/src/core/scene/sceneEdits.ts
packages/core/src/core/scene/sceneJournals.ts
packages/core/src/core/scene/sceneMutators.ts
packages/core/src/core/scene/scenePoseAdapter.ts
packages/core/src/core/scene/sceneRecording.ts
packages/core/src/core/scene/sceneRegistry.ts
packages/core/src/core/scene/sceneReplay.ts

<!-- done: 4 findings, files read: 13 -->
