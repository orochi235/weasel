## A cell left and re-entered while its load is in flight is held empty and never reloaded
- where: packages/core/src/core/stream/streamScene.ts:107 (streamScene, `load`)
- scenario: the view wants cell A, its load starts; the next `update` no longer wants A, so TileStream aborts the load; a third `update` wants A again before the load settles (a quick pan back and forth). The load resolves, `load` sees `signal.aborted` and returns `[]`. TileStream (`packages/tiles/src/stream.ts:126`) holds a payload whose aborted load is wanted again instead of releasing it, and `done` does not requeue a cell it now holds. Result: cell A is held with no nodes, so its content stays missing until A is trimmed out and loaded afresh. It should either add the loaded specs, or report the cell as not loaded so it is asked for again.
- evidence: read (traced against `TileStream.pump`)
- severity: medium
- fix: packages/core/src/core/stream/streamScene.ts, packages/tiles/src/stream.ts
- size: line
- cause: the abort check in `load` contradicts the stream's rule for keeping an aborted load that is wanted again
- confidence: sure

## Dropping a cell removes streamed descendants that belong to cells still in view
- where: packages/core/src/core/stream/streamScene.ts:118 (streamScene, `release`)
- scenario: a source answers a parent node in cell A and its child in cell B (`SceneSource.load` allows nodes "as roots or under each other", and `holders` tracks parents across cells). The view leaves A but still shows B. `kept` only keeps a node whose removal closure reaches a node that is *not* streamed, and the child is streamed, so `removeMany([parent])` also removes the child, which is still on screen. B is still held, so the child is never reloaded. Its id also stays in `streamed`, so `stats().nodes` overcounts. A node whose closure reaches a streamed node of another held cell should be kept, or that cell should be invalidated.
- evidence: read
- severity: medium
- size: function
- cause: the removal closure is checked only for nodes that are not streamed, not for nodes owned by other cells
- confidence: likely

## A new `source` gives a stream with no view, so nothing loads until the view moves
- where: packages/core/src/core/stream/useSceneStream.ts:17 (useSceneStream)
- scenario: a component swaps `source` (another dataset) while the view stays still. `useMemo` builds a new `StreamHandle` whose `last` is `null`, so `attach` replays nothing. The old stream is disposed and its nodes are removed. The doc says to call `update` from `onViewChange` "and once with the first view", which has already been done, so the canvas stays empty until the user pans. The handle should carry the last view across a new source, as it already does across an effect rerun.
- evidence: read
- severity: medium
- size: function
- cause: the replayed view lives on the per-source handle
- confidence: likely

## legalSelection's `add`/`toggle`/`applyClick` publish an illegal selection before settling it
- where: packages/core/src/core/selection/legalSelection.ts:52 (legalSelection view `add`, `toggle`, `applyClick`)
- scenario: calling `view.add(lockedId)` runs `api.add(lockedId)` first, which writes and notifies subscribers with a selection holding the locked node. `settle()` then writes a second time to remove it. Subscribers of the raw store (chrome, a layers panel, `usePublishSelection`) see the illegal selection for one notification, and every such call makes two store writes instead of zero. `set` narrows before writing; the other mutators should compute their result and write once, or no-op when the id is not selectable.
- evidence: read
- severity: low
- size: function
- cause: the write is checked after it reaches the store, not before
- confidence: likely

## legalSelection's one-slot cache gives a new view on each alternate call with two rules
- where: packages/core/src/core/selection/legalSelection.ts:30 (legalSelection)
- scenario: two consumers wrap the same `api` with different `selectable` functions (two scenes' rules, or an inline arrow). Each call overwrites the single `views` entry, so the calls alternate and each returns a fresh view. The doc's promise that the view is "as stable a memo or effect dependency as `api`" breaks: effects keyed on it rerun every render, and `useLegalSelection` with unstable rules does the same.
- evidence: read
- severity: low
- size: line
- cause: the cache is keyed on `api` alone, not on `api` and `selectable`
- confidence: sure

## usePointerStylus keeps `hovering: true` after its target element changes
- where: packages/core/src/core/stylus/usePointerStylus.ts:72 (usePointerStylus rebind effect)
- scenario: a ref target moves from element X (pointer over it, so `hovering: true`) to element Y, or the ref empties. The old listeners are removed before X's `pointerleave` arrives, and nothing resets `hovering`, so the state reports hovering until Y happens to see a `pointerleave`. Rebinding should reset `hovering` (and the last sample) to idle.
- evidence: read
- severity: low
- size: line
- cause: state is not reset on rebind
- confidence: likely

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

<!-- done: 6 findings, files read: 28 -->
