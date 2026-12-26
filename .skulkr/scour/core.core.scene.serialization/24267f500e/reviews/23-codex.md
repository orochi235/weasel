## Undo can rewrite a different node that reused an edited node's ID
- where: packages/core/src/core/scene/staleReplay.ts:98 (misfit)
- scenario: Record a pose change on A, then perform an untracked deletion and add a new mark under A's ID in a later edit. Undo finds an ID match and writes the deleted mark's previous pose onto the new mark. Replay should skip the stale write so the new mark keeps its authored pose. The same check covers data, flags, layout and declared fields.
- evidence: read
- severity: high
- fix: packages/core/src/core/scene/opMemory.ts, packages/core/src/core/scene/nodeLineage.ts
- size: design
- cause: field edits check ID membership without tracking node incarnation
- confidence: sure

## Replaying an old sibling reorder can reparent a node
- where: packages/core/src/core/scene/staleReplay.ts:69 (misfit)
- scenario: Reorder a child within group A, then use an untracked move to put it in group B. Undoing the reorder passes because A is still a valid parent. The handler detaches the child from B and attaches it to A, even though the recorded edit only changed sibling order. Undo should leave the untracked reparent intact.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/kitOps.ts
- size: function
- cause: replay treats a sibling reorder as a reparent after its parent changes
- confidence: sure

## A new node can inherit a removed node's scroll and previews across separate edits
- where: packages/core/src/core/scene/sessionHost.ts:80 (forgetGone)
- scenario: Give a container a scroll offset, remove it in a batch, and have a scene subscriber add a new container under the vacated ID when the completed removal is published. The notifier flushes queued cleanup after that subscriber runs. The ID is present by then, so the new container retains the old scroll and previews. The two mutations are separate edits, unlike a same-ID replacement within one edit.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneRecording.ts, packages/core/src/core/scene/notifier.ts
- size: design
- cause: view cleanup checks ID membership after subscribers can start another edit
- confidence: sure

## Skipping a missing pose derivation shifts an envelope's children
- where: packages/core/src/core/scene/serialization.ts:156 (specsFromSerialized)
- scenario: Save a version 3 group at authored x=100 with `dependsOn: 'children'` and a registered custom union-style `derivePose`. Its child at x=20 is saved at x=20 in the frame above the group. Load with the key absent and `unknownKeys: 'skip'`. The group now defines a frame, so the child draws at x=120 under a translation composition. The load should omit the missing function while preserving the child's placement.
- evidence: read
- severity: high
- fix: packages/core/src/core/scene/worldSave.ts
- size: design
- cause: dropping the key changes the meaning of stored child coordinates
- confidence: sure

## A child edit misses derivations that read it through its parent
- where: packages/core/src/core/scene/sceneTouches.ts:173 (reached)
- scenario: An edge depends on a fixed-size group G and attaches to the first child's pose via the documented `DerivedDep.children` lookup. Move that child with `setPose`. The journal names the child, but G has no `dependsOn: 'children'` and its child list did not change. The touched feed omits the edge, so an incremental index can leave it at its old bounds. The edge's container version can also stay unchanged.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/childrenVersions.ts, packages/core/src/core/scene/nodeStore.ts
- size: design
- cause: dependency propagation walks up only through child-derived containers
- confidence: sure

## A scroll composition method loses its receiver
- where: packages/core/src/core/scene/scrollOffsets.ts:119 (scrolledFrames)
- scenario: Implement the documented optional `PoseComposition.scroll` as a method that calls a helper on its composition instance to convert the offset. After a container scrolls, folding its child frame calls the method without the instance and throws when reading the helper. The documentation requires detached calls for compose and decompose, while the scroll method has no such restriction.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the optional scroll method is extracted and called unbound
- confidence: sure

## Undoing a layer addition can remove a different layer that reused its ID
- where: packages/core/src/core/scene/staleReplay.ts:95 (misfit)
- scenario: Add a user layer, then use untracked edits to remove it and create a differently named empty layer under the same ID. Undo the recorded addition. The replacement passes the user-layer and occupancy checks and is deleted. Undo should preserve the replacement layer and skip the stale addition's inverse.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/opMemory.ts, packages/core/src/core/scene/layerOps.ts
- size: design
- cause: layer replay identifies a layer solely by ID
- confidence: sure

## A document subscriber's edit can record another session's selection
- where: packages/core/src/core/scene/sessionHost.ts:98 (actingAs)
- scenario: Select A on the base scene and B in an editing session. Have a base-scene subscriber make a guarded, one-time edit to C through the base scene when the session commits a batch. The subscriber runs before the session wrapper restores the acting session, so its independent edit records B. Undo the subscriber's edit from the base scene and it restores B instead of A.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/scene.ts, packages/core/src/core/scene/sceneRecording.ts, packages/core/src/core/scene/editingSession.ts
- size: design
- cause: synchronous subscribers inherit the acting session of the edit they observe
- confidence: sure

## A parallax anchor accepted by the scene can make its own snapshot unloadable
- where: packages/core/src/core/scene/snapshotShape.ts:82 (isXY)
- scenario: Set a layer's parallax anchor to a browser `DOMPoint` picked from a transformed canvas. Its numeric x and y satisfy the anchor type and the camera reads them normally. The in-memory `toJSON()` snapshot retains the point instance through `detach`, but a direct `loadScene(scene.toJSON())` throws because the anchor is not plain. The declared coordinate fields should round-trip through the in-memory snapshot.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/serialization.ts
- size: function
- cause: the snapshot writer keeps structural point instances the validator rejects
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

<!-- done: 9 findings, files read: 13 -->
