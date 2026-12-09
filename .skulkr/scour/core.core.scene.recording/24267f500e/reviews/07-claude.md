## scenePoseAdapter/documentReads `getPose` throws a TypeError on an id the scene does not hold, while the same adapter's `getParent` and `definesFrame` answer for it
- where: packages/core/src/core/scene/scenePoseAdapter.ts:14 (scenePoseAdapter getPose); packages/core/src/core/scene/sceneMutators.ts:105 (documentReads getPose)
- scenario: `composeWorldPose` walks `getParent` up a chain; `definesFrame` answers `true` for a missing id (`node === undefined ||`), so a parent id that a node still names but the scene no longer holds (mid-batch, after the parent's removal op and before the child's, or a stale id handed in by a caller) is pushed onto the chain and then `getPose(id)` runs `documentPose(scene, scene.get(id)!)` → `poseIn(source, undefined, ...)` throws a bare "Cannot read properties of undefined". The sibling adapter in `canvas/derivedPath.ts:107` answers `undefined` for the same question, and `adapterWorldPose.ts` also tolerates a missing node in `definesFrame`. Should be one answer: either a named error or a tolerated miss, consistently across the three reads.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/scenePoseAdapter.ts, packages/core/src/core/scene/sceneMutators.ts
- size: line
- cause: non-null assertion on a lookup the rest of the adapter treats as fallible
- confidence: likely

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

<!-- done: 1 findings, files read: 13 -->
