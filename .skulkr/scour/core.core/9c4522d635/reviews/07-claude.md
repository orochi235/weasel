## A cell the view leaves and re-enters while its load is in flight is held empty for good
- where: packages/core/src/core/stream/streamScene.ts:107 (streamScene, `load`)
- scenario: The view pans off cell C while C's `source.load` is running, so TileStream aborts it. The view comes back before the load settles, and the source resolves normally because it ignores or outruns the signal. `load` sees `signal.aborted` and returns `[]`. TileStream (`packages/tiles/src/stream.ts:126`) keeps an aborted load that is wanted again, so it holds C with an empty payload. Its `done` only requeues a key that is not held, so C is never loaded again until trim evicts it and the view re-wants it. Panning back and forth quickly shows a blank cell where nodes should be. Expected: C's nodes get added, or the load rejects so TileStream requeues it.
- evidence: read
- severity: medium
- fix: packages/core/src/core/stream/streamScene.ts
- size: line
- cause: aborted load resolves with an empty payload that the tile stream keeps
- confidence: likely

## A recorded sibling reorder on a streamed node doesn't adopt it, so undo loses its target
- where: packages/core/src/core/stream/streamScene.ts:91 (streamScene, edit pass)
- scenario: The adopt pass reads only `posed`, `dataChanged`, `reparented` and `removed`. `SceneEditSummary` says outright that a reorder among siblings is not in `reparented` (`scene/editPass.ts:19`), and no other list carries it. So: the user brings a streamed node to front, which is recorded. Then they pan away, and `release` removes the node untracked. Undo of the reorder now targets a node that is gone. The `SceneSource.load` contract says any recorded edit keeps the node in the scene for good.
- evidence: read
- severity: medium
- fix: packages/core/src/core/stream/streamScene.ts, packages/core/src/core/scene/editPass.ts
- size: function
- cause: the edit summary has no field for z-order changes
- confidence: likely

## A source load that throws partway through adding its nodes leaves them in the scene for good
- where: packages/core/src/core/stream/streamScene.ts:109 (streamScene, `load`)
- scenario: `scene.untracked(() => fresh.map((spec) => scene.add(spec)))` can throw partway through the list. Two ways a source can make that happen: it lists a child before its parent, or it names a parent that lives in a cell not loaded yet. The nodes added before the throw stay in the scene but never reach `streamed`, so no release removes them. TileStream reports the error and retries the cell later. The retry filters those ids out (`scene.get(spec.id) !== undefined`), so they are never streamed or dropped: they leak into the document, and `dispose` leaves them too.
- evidence: read
- severity: low
- size: function
- cause: there is no rollback or tracking of a partial add on a throw
- confidence: likely

## `useSceneStream` loses the view when `scene` or `source` changes, so the new stream stays empty
- where: packages/core/src/core/stream/useSceneStream.ts:17 (useSceneStream / StreamHandle)
- scenario: A new `source` (for example, switching datasets) builds a new `StreamHandle` whose `last` is null. `attach` therefore replays nothing. The caller drives `update` from `onViewChange`, which fires only when the view moves, so the new source shows nothing until the user pans or zooms. The old handle's last view is thrown away. Expected: the new stream loads around the current view at once.
- evidence: read
- severity: medium
- size: function
- cause: the last view is kept per handle and not carried across handles
- confidence: likely

## `usePointerStylus` with an explicit `null` element listens to the whole window
- where: packages/core/src/core/stylus/usePointerStylus.ts:64 (usePointerStylus)
- scenario: `target == null ? window : …` treats an explicit `null` like `undefined`. A caller holding its element in state (a callback-ref pattern, `useState<Element | null>(null)`) passes `null` until the element mounts. Until then the hook reports every pointer move and hover on the page. With an empty `RefObject`, the same hook listens to nothing, as its doc promises. Expected: `null` listens to nothing, and only an omitted target falls back to `window`.
- evidence: read
- severity: low
- size: line
- cause: `== null` conflates undefined and null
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
