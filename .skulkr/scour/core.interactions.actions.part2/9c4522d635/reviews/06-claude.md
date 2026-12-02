## useStandardDeps shadows any outer source of a standard dep it was not given with `undefined`
- where: packages/core/src/interactions/actions/useActionSet.ts:52 (useStandardDeps)
- scenario: a host calls `useStandardDeps({ selection, scene, history })` without `view` (labkit's `examples/3d-lab/SolidInstrument.tsx:278` does this; so does any `useStandardActions(deps)` caller passing a partial bag) under a registry where `view` is already sourced — earlier in the same scope or in an outer one. Each key in `['selection','view','scene','history']` is registered unconditionally as `() => depsRef.current[key]`, which ignores `below` (`DepSource` in `routing/.../depNode.ts:45`). The registry stacks it newest-live, so `get('view')` now answers `undefined` instead of the outer source. It should register only the keys given, or fall back to `below()`, as `operands` and `activeTool` already fall back.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/useActionSet.ts
- size: line
- cause: source ignores `below`
- confidence: likely

## useNotices throws outside a DepRegistryProvider, though its doc says it silently does nothing
- where: packages/core/src/interactions/actions/useNotices.ts:8 (useNotices)
- scenario: mount a component calling `useNotices(n)` with no `<DepRegistryProvider>` above it. `useDepSource` calls `useDepRegistry()`, which throws `useDepRegistry: no DepRegistryProvider in scope` (`routing/.../depRegistry.tsx:24-27`). The docstring promises a silent no-op, so a host following it crashes its render. Either use `useOptionalDepRegistry` and register when present, or correct the doc.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/actions/useNotices.ts
- size: function
- cause: doc/code disagree on missing registry
- confidence: sure

## inPlane rewrites `a`/`b`/`center`/`radius`/`samples` in every insert preview's extras, a consumer kind's included
- where: packages/core/src/interactions/actions/planeInput.ts:322 (insertExtrasFromPlane)
- scenario: a consumer insert kind on a parallax layer publishes `extras: { center: <some anchor>, radius: 4 }` (or any key named `a`, `b`, `center`, `radius`, `outerRadius`, `samples`) meaning something other than the kit's geometry, such as a radius in screen px or a value that is already camera-world. `insertExtrasFromPlane` never looks at `ov.shape`, so it maps those keys through `fromPlane` and divides `radius` by the plane scale. The docstring says "A consumer kind's extras are opaque, and pass through". It should map only for the kit shapes `insertPreviewExtent` reads (`line`, `polygon`, `star`, `pencil`), passing the shape in.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/actions/planeInput.ts
- size: function
- cause: extras mapped without checking the shape
- confidence: sure

## commitRunOps runs the transform followers on an empty batch; finishTransformOps skips them
- where: packages/core/src/interactions/actions/runLifecycle.ts:115 (commitRunOps)
- scenario: a transform gesture ends with `given = []` (a behavior's `onEnd` claims the commit with `[]`, which `reduceBehaviorEnd` documents as a claim). `commitRunOps` calls `target.finish([], label)`, so every `transformFollowers` `finish` runs and may add ops of its own, which then commit. `finishTransformOps` (`transformFinish.ts:63`) answers the same question with `ops.length > 0 ? finish(...) : ops` and commits nothing for an empty batch. The same "finish this transform's batch" decision has two answers depending on the path. Route both through `finishTransformOps`.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/actions/runLifecycle.ts, packages/core/src/interactions/actions/transformFinish.ts
- size: line
- cause: duplicate finish logic with a different empty-batch guard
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

<!-- done: 4 findings, files read: 26 -->
