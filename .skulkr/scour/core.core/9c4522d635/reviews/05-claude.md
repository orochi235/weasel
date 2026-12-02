## A cell whose load is aborted and then wanted again before it settles is held empty, and never reloads while it stays in view
- where: packages/core/src/core/stream/streamScene.ts:115 (streamScene, the `load` passed to `TileStream`)
- scenario: the view pans off a cell while its `source.load` is in flight (the stream aborts it), then pans back before the load settles. A source that ignores `signal` (or resolves before seeing it) resolves with the cell's specs; `streamScene`'s load sees `signal.aborted` and returns `[]`. `TileStream` (packages/tiles/src/stream.ts:126) keeps an aborted load's payload as held when the tile is wanted again, and `done()` doesn't requeue it because it is now held. So the cell is held with no nodes, and stays empty for as long as the view keeps it, until it is trimmed and loaded again. It should either add the specs (the cell is wanted) or return a rejection so the stream asks again.
- evidence: read (streamScene.ts load; tiles/src/stream.ts pump/done)
- severity: medium
- fix: packages/core/src/core/stream/streamScene.ts
- size: line
- cause: aborted load mapped to an empty payload that the stream keeps when the cell is re-wanted
- confidence: sure

## A spec that throws partway through `scene.add` leaves the cell's earlier nodes in the scene, untracked by the stream, forever
- where: packages/core/src/core/stream/streamScene.ts:117 (streamScene, `load`)
- scenario: a cell's specs include one `scene.add` rejects, such as a duplicate id or a `parent` that isn't in the scene. `fresh.map((spec) => scene.add(spec))` throws after adding the specs before it. Nothing records those ids in `streamed`, and the load rejects, so `onError` fires and the stream asks for the cell again. On the retry, the nodes already added fail the `scene.get(spec.id) === undefined` filter and are skipped. They are never streamed and never adopted, so no release ever removes them: the stream leaks them into the document, outside undo, and `dispose` leaves them too. What should happen: roll back the partial add, or record each id as it is added.
- evidence: read
- severity: low
- size: function
- cause: batch add not atomic, ids recorded only after the whole map returns
- confidence: likely

## `usePointerStylus` listens on `window` when handed a null element, not on nothing
- where: packages/core/src/core/stylus/usePointerStylus.ts:66 (usePointerStylus, the per-commit effect)
- scenario: a caller passes an element held in state from a callback ref (`const [el, setEl] = useState<Element | null>(null)`), which the signature types as `Element | null`. Until the element mounts, `target == null` sends the hook to `window`, so moves and the page root's hover anywhere on the page update the state. A ref whose `current` is null listens to nothing, as the docs say. An explicit null element should do the same; only an omitted target should mean `window`. Once the hook moves to the element, `hovering` keeps whatever the page root last set (no `pointerleave` arrives from the old listener).
- evidence: read
- severity: low
- size: line
- cause: `== null` treats null like undefined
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

<!-- done: 3 findings, files read: 28 -->
