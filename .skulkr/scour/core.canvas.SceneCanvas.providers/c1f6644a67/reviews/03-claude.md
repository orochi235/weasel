# Findings: core.canvas.SceneCanvas.part1_1

## A throwing frame hook is reported again each time its contribution rebuilds the hook, not once per contribution and phase
- where: packages/core/src/canvas/SceneCanvas/contributionFrameHooks.ts:34 (runContributionFrameHooks)
- scenario: a contribution whose `afterPaint` is an inline arrow rebuilt on each render (an entry made in a component body without memoizing) and that throws on every frame. The doc promises one `console.error` per contribution and phase. Because `reported` is keyed by the hook's identity, every new closure starts with an empty set, so the error is logged again after every rebuild. A canvas that re-renders while the error happens logs it over and over. The `${phase}:${entry.id}` string already names the contribution and phase, so the key should be that string (a `Set<string>`), not the hook.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/contributionFrameHooks.ts
- size: function
- cause: dedupe keyed on hook identity instead of contribution id
- confidence: likely

## Files read
packages/core/src/canvas/SceneCanvas/ActionsProviderIfRoot.tsx
packages/core/src/canvas/SceneCanvas/CanvasKitProviders.tsx
packages/core/src/canvas/SceneCanvas/DepRegistryProviderIfRoot.tsx
packages/core/src/canvas/SceneCanvas/DevHuds.tsx
packages/core/src/canvas/SceneCanvas/PointerProviderIfRoot.tsx
packages/core/src/canvas/SceneCanvas/PresetComponents.tsx
packages/core/src/canvas/SceneCanvas/SceneCanvasInput.tsx
packages/core/src/canvas/SceneCanvas/SurfaceDeclarations.tsx
packages/core/src/canvas/SceneCanvas/actionProps.ts
packages/core/src/canvas/SceneCanvas/brushOverlay.ts
packages/core/src/canvas/SceneCanvas/builtinToolSets.ts
packages/core/src/canvas/SceneCanvas/canvasPassThrough.ts
packages/core/src/canvas/SceneCanvas/contributionFrameHooks.ts
packages/core/src/canvas/SceneCanvas/coordTrace.ts
packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts
packages/core/src/canvas/SceneCanvas/defaultNodeRouting.ts
packages/core/src/canvas/SceneCanvas/describePresets.ts

<!-- done: 1 findings, files read: 17 -->
