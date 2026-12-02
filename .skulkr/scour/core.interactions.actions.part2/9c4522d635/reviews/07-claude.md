## useNotices throws outside a DepRegistryProvider, though its doc promises a silent no-op
- where: packages/core/src/interactions/actions/useNotices.ts:8 (useNotices)
- scenario: a host component calls `useNotices(toaster)` in a tree with no `<DepRegistryProvider>` (e.g. rendered before or beside `<SceneCanvas>`). `useDepSource` calls `useDepRegistry()`, which throws "useDepRegistry: no DepRegistryProvider in scope" (packages/routing/src/interactions/actions/depRegistry.tsx:24-29), so the render crashes. The doc says it "silently does nothing outside a `<DepRegistryProvider>`".
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/useNotices.ts
- size: function
- cause: uses throwing useDepSource instead of useOptionalDepRegistry
- confidence: sure

## useStandardDeps registers a source for every key even when unset, shadowing sources beneath it
- where: packages/core/src/interactions/actions/useActionSet.ts:58 (useStandardDeps)
- scenario: a canvas calls `useStandardDeps({ scene, view })` with no `selection`/`history`/`operands`, inside a scope where another provider (an outer scope or a source registered earlier) already answers `selection` or `history`. The registered thunk `() => depsRef.current[key]` returns `undefined` and never calls `below`, and `readFrom` (packages/routing/src/interactions/actions/depNode.ts:96-100) takes a source's answer as final, so `deps.selection`/`deps.history` read `undefined` for every action. Same for `operands`: a consumer's own `operands` source registered below is replaced by the selection whenever `deps.operands` is unset. Unset keys should fall through (`?? below()`).
- evidence: read
- severity: medium
- size: function
- cause: source ignores `below` when its value is undefined
- confidence: likely

## Files read
packages/core/src/interactions/actions/moveOptions.ts
packages/core/src/interactions/actions/notices.ts
packages/core/src/interactions/actions/operands.ts
packages/core/src/interactions/actions/pathCommands/pathNodes.ts
packages/core/src/interactions/actions/pathGestureTags.ts
packages/core/src/interactions/actions/pbt.fixture.ts
packages/core/src/interactions/actions/pbtScene.fixture.ts
packages/core/src/interactions/actions/planeInput.ts
packages/core/src/interactions/actions/pointerState.ts
packages/core/src/interactions/actions/poseDescriptorDep.ts
packages/core/src/interactions/actions/poseFrame.ts
packages/core/src/interactions/actions/regionSelectDeps.ts
packages/core/src/interactions/actions/resizeOptions.ts
packages/core/src/interactions/actions/resolveOverlays.ts
packages/core/src/interactions/actions/resolvePreviews.ts
packages/core/src/interactions/actions/rotateOptions.ts
packages/core/src/interactions/actions/runLifecycle.ts
packages/core/src/interactions/actions/selectionSubtree.ts
packages/core/src/interactions/actions/settleWithinRounding.ts
packages/core/src/interactions/actions/snapDep.ts
packages/core/src/interactions/actions/spatialReference.ts
packages/core/src/interactions/actions/testUtils.ts
packages/core/src/interactions/actions/transform-again/memory.ts
packages/core/src/interactions/actions/transformFinish.ts
packages/core/src/interactions/actions/useActionSet.ts
packages/core/src/interactions/actions/useNotices.ts

<!-- done: 2 findings, files read: 26 -->
