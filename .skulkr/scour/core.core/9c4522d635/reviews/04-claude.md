## Releasing a cell removes streamed dependents and children that belong to other, still-held cells
- where: packages/core/src/core/stream/streamScene.ts:111 (streamScene, `release`)
- scenario: Cell A loads node `a`. Cell B, which is still on screen, loads a connector `b` with `dependsOn: ['a']` (or a child under `a`). The view leaves A and A is released. `scene.removalClosure(['a'])` holds `b`, but `b` is in `streamed`, so `a` is not kept and `removeMany(['a'])` takes `b` as well. The connector disappears from a cell the view still shows. It never comes back, because B is still held and is not reloaded. `b` also stays in `streamed`, so `stats().nodes` counts a node that is gone. What should happen: a node whose closure reaches a streamed node of a cell still held should be kept, or that node should be dropped from its cell's bookkeeping and its cell reloaded.
- evidence: read (`Scene.removalClosure` in core/scene/types.ts:149 includes dependents and their subtrees; `kept` only tests `!streamed.has(n)`)
- severity: medium
- fix: packages/core/src/core/stream/streamScene.ts
- size: function
- cause: closure test treats any streamed node as droppable, regardless of its cell
- confidence: likely

## A new `source` or `scene` in `useSceneStream` starts a stream that loads nothing until the view moves
- where: packages/core/src/core/stream/useSceneStream.ts:17 (useSceneStream / StreamHandle)
- scenario: An app swaps datasets, passing a new `source`. `useMemo` builds a new `StreamHandle` whose `last` is `null`. `attach()` replays no view, so the new stream loads no cells. The old stream's nodes are disposed, and the canvas stays empty until the next `onViewChange` (a pan or zoom). The class doc says the handle "Replays the last view", but that holds only within one handle. What should happen: the last view should carry over to the replacement handle (for example, keep `last` in a ref the hook owns) so the new stream loads immediately.
- evidence: read
- severity: medium
- fix: packages/core/src/core/stream/useSceneStream.ts
- size: function
- cause: last view stored per handle, lost on handle replacement
- confidence: sure

## A cell load whose `scene.add` throws partway leaves the nodes added before it in the scene for good, unowned
- where: packages/core/src/core/stream/streamScene.ts:98 (streamScene, `load`)
- scenario: A source answers a cell whose third spec is invalid (for example, its parent is missing). `scene.untracked(() => fresh.map(scene.add))` adds the first two nodes, then throws. They are never put in `streamed`, and the load rejects, so `onError` fires and the cell is retried. On the retry, the filter `scene.get(spec.id) === undefined` skips those two, so they are never streamed and no release ever removes them. They pile up as if they were the document's own nodes. What should happen: the load should record each id as it is added, or roll back the partial adds, before rethrowing.
- evidence: read
- severity: low
- fix: packages/core/src/core/stream/streamScene.ts
- size: function
- cause: bookkeeping happens only after every add succeeds
- confidence: likely

## `stableStringify` writes `undefined`, functions and symbols inside an array as `null`, so they collide with a real `null`
- where: packages/core/src/core/stableStringify.ts:25 (stableStringify, `sorted` array branch)
- scenario: `stableStringify([undefined]) === stableStringify([null])`, and both are `"[null]"`. The doc promises "two values produce one string only when they are equal", and says a value JSON writes nothing for becomes the bare word `undefined`. That only happens at the top level and in object members, which are filtered out, not in array slots. Equality callers such as forge's `Workshop.tsx:178` (`setLabValues`) and `frameLink.ts:84` then treat a change between `null` and `undefined` in an array-valued global as no change. What should happen: array slots should get a tag of their own, or the doc should drop the promise.
- evidence: read
- severity: low
- size: line
- cause: array members not tagged the way object members are filtered
- confidence: sure

## `stableStringify` writes every `Map` and `Set` as `{}`, so two with different contents compare equal
- where: packages/core/src/core/stableStringify.ts:27 (stableStringify, `sorted` object branch)
- scenario: `stableStringify(new Map([['a', 1]])) === stableStringify(new Map())`: both are `"{}"`, because `Object.entries` of a `Map` or `Set` is empty. A cache key built with it (`forge/src/shell/instrumentCache.ts:67`, `labkit/src/lab/openLab.ts:56`) for an entry holding a Map or Set reuses a stale entry. This breaks the module's stated promise that strings match only when values are equal. What should happen: tag them like bigint (`{"$type":"map","value":[…]}`), or state the limit in the doc.
- evidence: read
- severity: low
- size: function
- cause: only JSON-shaped values are tagged; keyed collections fall through to `Object.entries`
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
