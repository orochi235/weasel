## `defaultActiveTool` naming a tool left out of the registry throws for a built-in but warns for a preset's own tool
- where: packages/core/src/canvas/SceneCanvas/useCanvasTools.ts:183 (seedOf)
- scenario: `<SceneCanvas tools={{ hand: false }} defaultActiveTool="hand">` (or any built-in `defaultTools`/presets did not mount). `seedOf` returns `"hand"` because it is not in `presetOwnTools`, `useTools` gets `active: "hand"`, and its mount-time check throws `useTools: active "hand" not in registry`, crashing the canvas. A preset's own tool missing from the registry in the same way (`tools={{ pen: false }} defaultActiveTool="pen"`, or one left out for inserting nothing) is handled differently: a dev warning, and the canvas starts on `select`. One question, "the seed names a tool this registry does not hold", gets two answers.
- evidence: read (useTools.ts:180-184 throws on an `active` the registry lacks)
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useCanvasTools.ts
- size: line
- cause: seedOf softens only the own-tool case
- confidence: sure

## With `geometry.pickEvery` set, the asking view's and the surface's alpha gates are silently dropped
- where: packages/core/src/canvas/SceneCanvas/usePointPick.ts:59 (usePointPick walk)
- scenario: a `<CanvasView>` or surface fades a node to alpha 0 through `alphaOf` (`view.alphaOf` or the surface `alphaOf`). The default walk (`viewAlpha` into `scenePickSource`) and the id-frame path (`reachableHits` with `alphaOf`) both drop that node from the hits. The `pickEveryProp` branch hands the caller only `viewId` and `layerIsPainted`, and its result is filtered only by `isPointerInteractive`. So the invisible node is still hit, hovered and selected on a canvas that sets `pickEvery`. The layer gate is honored on this path but the alpha gate is not, so the two gates disagree.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/usePointPick.ts
- size: function
- cause: alpha gate not applied after the caller's pickEvery
- confidence: likely

## The "partial action with no default" warning is suppressed forever once its id is marked, even if it never fires
- where: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts:132 (applyActionsProp)
- scenario: `actions={{ foo: { label: 'X' } }}`. On the first apply some other code registers `foo` before the microtask runs, so no warning is printed, but `warnedIds` already holds `foo`. Later the registrant goes away (a tool unmounts, the preset changes), or the prop is reused on a registry where `foo` never exists. The partial entry is now a silent no-op and the warning never fires, because `warnedIds.has(slotId)` is checked before the microtask, not by it.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts
- size: line
- cause: dedup mark set before the deferred check decides to warn
- confidence: sure

## Files read
packages/core/src/canvas/SceneCanvas/toolRegistry.ts
packages/core/src/canvas/SceneCanvas/useActionTunings.ts
packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts
packages/core/src/canvas/SceneCanvas/useBakedScene.ts
packages/core/src/canvas/SceneCanvas/useBestHit.ts
packages/core/src/canvas/SceneCanvas/useBuiltinTools.ts
packages/core/src/canvas/SceneCanvas/useCanvasCamera.ts
packages/core/src/canvas/SceneCanvas/useCanvasDispatcher.ts
packages/core/src/canvas/SceneCanvas/useCanvasSelection.ts
packages/core/src/canvas/SceneCanvas/useCanvasTools.ts
packages/core/src/canvas/SceneCanvas/useChromeAffordances.ts
packages/core/src/canvas/SceneCanvas/useContentBounds.ts
packages/core/src/canvas/SceneCanvas/useContributionRoles.ts
packages/core/src/canvas/SceneCanvas/useDepartureGhostLayer.ts
packages/core/src/canvas/SceneCanvas/useDispatcherOverlayLayer.ts
packages/core/src/canvas/SceneCanvas/useEdgePan.ts
packages/core/src/canvas/SceneCanvas/useHeldModifiers.ts
packages/core/src/canvas/SceneCanvas/useIgnoredProps.ts
packages/core/src/canvas/SceneCanvas/useMagnificationCheck.ts
packages/core/src/canvas/SceneCanvas/useNodeKinds.ts
packages/core/src/canvas/SceneCanvas/usePointPick.ts
packages/core/src/canvas/SceneCanvas/usePresetTraits.ts
packages/core/src/canvas/SceneCanvas/usePreviewGhostLayer.ts
packages/core/src/canvas/SceneCanvas/useSceneCanvasHandle.ts

<!-- done: 3 findings, files read: 24 -->
