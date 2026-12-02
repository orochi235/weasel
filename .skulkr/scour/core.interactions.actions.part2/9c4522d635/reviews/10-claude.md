## useNotices throws outside a DepRegistryProvider, though its doc says it silently does nothing
- where: packages/core/src/interactions/actions/useNotices.ts:8 (useNotices)
- scenario: a host component calls `useNotices(toaster)` outside `<SceneCanvas>`/`<DepRegistryProvider>` (e.g. in an app shell that renders before or beside the canvas), trusting the doc's "Silently does nothing outside a `<DepRegistryProvider>`". `useDepSource` calls `useDepRegistry()`, which throws `useDepRegistry: no DepRegistryProvider in scope` (packages/routing/src/interactions/actions/depRegistry.tsx:24-29), so the render crashes instead of no-oping.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/useNotices.ts
- size: function
- cause: doc promises the optional-registry contract; code uses the throwing hook
- confidence: sure

## useStandardDeps registers a source for every key, so an unset key shadows the dep beneath it with `undefined`
- where: packages/core/src/interactions/actions/useActionSet.ts:52-64 (useStandardDeps)
- scenario: `useStandardDeps({ selection, scene, history })` with no `view` (as `packages/labkit/examples/3d-lab/SolidInstrument.tsx:278` does, or `useStandardActions({ scene, selection })` from editing) registers a `view` source returning `undefined`. The registry does not fall through on an undefined answer (`readFrom` in packages/routing/src/interactions/actions/depNode.ts:96-100 returns whatever the newest source answers; only a source calling `below()` reaches older ones), so any `view` source registered earlier in this scope or in an outer scope reads as `undefined` to every action. Likewise the `operands` source answers `depReg.get('selection')` instead of `below()`, so an `operands` source registered beneath it (an outer scope's operand list) is replaced by the selection. Should: an unset key either is not registered or answers `below()`.
- evidence: read
- severity: medium
- size: function
- cause: sources ignore `below` for unset deps
- confidence: likely

## `clipboard.pasteEvent` yields to `ingest` only when both are in the same `useActionSet` call
- where: packages/core/src/interactions/actions/useActionSet.ts:109-114 (useActionSet)
- scenario: a canvas registers the standard set (with `clipboard.pasteEvent`) through one `useActionSet`/`useStandardActions` call and `ingestAction` through another (a second `useActionSet`, `useAction`, or a preset list mounted separately). `liveIds` only holds this call's ids, so both register and both answer Cmd/Ctrl+V, pasting twice — the very case `YIELDS_TO`'s doc ("stay unregistered while another one is registered") exists to prevent. The check should read the actions registry, not the local list.
- evidence: read
- severity: low
- size: function
- cause: yield check scoped to the local list, not the registry
- confidence: likely

## resolveOverlays keeps a zero-area insert preview whose drag has extent on one axis only
- where: packages/core/src/interactions/actions/resolveOverlays.ts:127-129 (resolveOverlays)
- scenario: a rect/ellipse insert dragged straight down gives `bounds` `{width: 0, height: 40}`. The guard drops only `width === 0 && height === 0`, so the overlay is resolved and painted as a degenerate sliver/line, though the `ResolvedOverlay` doc promises "a zero-area insert of anything but a pencil" is already gone. (A `line` legitimately has one zero axis, so the fix needs a per-shape test, e.g. area for box/radial kinds.)
- evidence: read
- severity: low
- size: line
- cause: zero-size test used where doc says zero-area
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
