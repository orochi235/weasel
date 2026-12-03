## streamScene's release throws on a streamed node a lock covers, after forgetting the cell's ids, so its nodes stay in the scene for good
- where: packages/core/src/core/stream/streamScene.ts:118 (release)
- scenario: a cell's nodes are streamed onto layer L; the user locks L (or locks a streamed node); the view pans away and TileStream releases the cell. `release` first deletes every id from `streamed`/`holders` (lines 114-117), then calls `scene.untracked(() => scene.removeMany(drop))`. `removeMany` runs `refuse(nid, 'remove')` on each id (treeEdits.ts:115), and that throws on a locked node. The throw comes out of `stream.update`/`trim`, so the caller's `onViewChange` throws. The nodes stay in the scene and are no longer streamed or adopted, so no later drop removes them, and a reload skips them because `scene.get(id)` finds them. Memory grows for every locked cell the view passes over. It should instead keep those nodes (adopt them, as it does for nodes held by the document), or remove them with locks lifted.
- evidence: read (treeEdits.ts removeMany → refuse; release order in streamScene)
- severity: medium
- fix: packages/core/src/core/stream/streamScene.ts
- size: function
- cause: removal not guarded against locks; bookkeeping cleared before the throwing call
- confidence: likely

## streamScene's load leaks the nodes already added when a later add in the same cell throws
- where: packages/core/src/core/stream/streamScene.ts:98 (load)
- scenario: `scene.untracked(() => fresh.map((spec) => scene.add(spec)))` adds the specs one at a time. `scene.add` throws on a locked target layer, a locked parent, a missing parent, or an id collision (treeEdits.ts addPayload). If spec k throws, specs 0..k-1 are already in the scene, but `streamed` never hears of them because the `forEach` after the map never runs. TileStream reports the error and asks for the cell again later. The reload filters those ids out (`scene.get(spec.id) !== undefined`), so no release ever removes them. Locking a layer while cells are still streaming in hits this. The adds should be all or nothing, or every id that did land should be recorded before the error propagates.
- evidence: read
- severity: medium
- fix: packages/core/src/core/stream/streamScene.ts
- size: function
- cause: partial batch not rolled back or tracked
- confidence: likely

## Dropping one cell removes streamed dependents and children that belong to cells still in view
- where: packages/core/src/core/stream/streamScene.ts:109 (release)
- scenario: a node in cell B names a node in cell A as its `parent` or in `dependsOn`. `holders` records this, so the source contract allows it. A was loaded first, so B's add succeeds. The view leaves A but keeps B. `kept` holds a node back only when its `removalClosure` reaches a node that is *not* streamed. B's node is streamed, so A's node is dropped, and `removeMany` cascades it away with B's still-wanted node. Because the edit is untracked, no edit pass fires. B's id stays in `streamed`, so `stats().nodes` overcounts, and the node does not come back while B is held. A node held by a streamed node in a cell that is still held should keep its holder.
- evidence: read
- severity: low
- fix: packages/core/src/core/stream/streamScene.ts
- size: function
- cause: closure check ignores streamed nodes of other held cells
- confidence: likely

## legalSelection caches one view per api, not one per (api, selectable) as its doc promises
- where: packages/core/src/core/selection/legalSelection.ts:28 (legalSelection)
- scenario: two callers wrap one SelectionApi with different `selectable` rules, for example two scenes that share a selection api. Each call evicts the other's entry in `views`, so each render returns a new view object. Any memo or effect keyed on it reruns every render, which breaks the stated guarantee "One view per `api` and `selectable`, so it is as stable a memo or effect dependency as `api`". Keying the cache as a WeakMap of `api` to a WeakMap/Map keyed by `selectable` would keep that promise.
- evidence: read
- severity: low
- fix: packages/core/src/core/selection/legalSelection.ts
- size: line
- cause: single-slot cache keyed on api only
- confidence: sure

## usePointerStylus keeps `hovering: true` after its target moves to another element
- where: packages/core/src/core/stylus/usePointerStylus.ts:64 (usePointerStylus binding effect)
- scenario: the pointer or pen is over element A, so `hovering` is true. The ref then points at element B, or `target` changes. The effect calls `bound.current.off()` and listens on B, but never resets `hovering`. A's `pointerleave` is no longer heard, so `hovering` stays true until the pointer happens to enter and leave B. Rebinding should reset `hovering` to false.
- evidence: read
- severity: low
- fix: packages/core/src/core/stylus/usePointerStylus.ts
- size: line
- cause: hover state not reset on rebind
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
packages/core/src/core/device/watchDevicePixelRatio.ts
packages/core/src/core/isPlainObject.ts
packages/core/src/core/modifierState.ts
packages/core/src/core/pbt.fixture.ts
packages/core/src/core/persistence/codec.ts
packages/core/src/core/persistence/pbt.fixture.ts
packages/core/src/core/persistence/sceneDocument.ts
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

<!-- done: 5 findings, files read: 28 -->
