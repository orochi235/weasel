## The "left out: inserts nothing" warning repeats on every render for a tool object rebuilt each render
- where: packages/core/src/canvas/SceneCanvas/toolRegistry.ts:72 (resolveToolRegistry)
- scenario: `<SceneCanvas tools={{ rect: { bindings: [{ kind: 'drag', actionId: 'insert', opts: { params: { kind: 'rect' } } }] } }}>` written inline, with a preset owning `rect` and no factory for `rect`. Each render passes a new tool object, so `warnedUnbuildable` (a WeakSet keyed on the tool) never matches and the console gets the same warning on every render. The patch warnings in the same function dedupe by message through `args.warned`, which `useBuiltinTools` keeps per canvas, so the function answers "warn once" two different ways and this path loses.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/toolRegistry.ts
- size: line
- cause: dedupe keyed on object identity instead of the per-canvas `warned` set
- confidence: likely

## A contribution's `requires` warning repeats on every render when the entry's `requires` object is rebuilt
- where: packages/core/src/canvas/SceneCanvas/useContributionRoles.ts:47 (checkEntryRequirements)
- scenario: a tool hook that returns `{ id, requires: { '@weasel-js/core': '^9' }, ... }` with `requires` written inline (no memo) fails the check. Each render brings a new `requires` object, so `warnedRequirements.has(requires)` never matches and `console.warn` fires on every render instead of once. The check runs during render, so every rerender (every dispatcher pump, for example) repeats it.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useContributionRoles.ts
- size: line
- cause: dedupe keyed on object identity, not on the message or entry id
- confidence: likely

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

<!-- done: 2 findings, files read: 24 -->
