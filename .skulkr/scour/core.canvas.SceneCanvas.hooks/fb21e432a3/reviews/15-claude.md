# Findings: core.canvas.SceneCanvas.part2_1

## Edge-pan scroll speed is off by any CSS scale on the canvas's ancestors
- where: packages/core/src/canvas/SceneCanvas/useEdgePan.ts:136 (edgePan.frame)
- scenario: The canvas sits inside an ancestor with `transform: scale(0.5)`, so `getBoundingClientRect()` is half of `layoutSize()`. `velocity()` returns `speed` in client (screen) px per second, measured against the client rect. `frame` turns that into world units by dividing by `view.scale` alone, which converts *layout* px. One world unit then spans `view.scale × 0.5` screen px, so the content scrolls at 450 screen px/s instead of the documented `speed` (900) "screen pixels a second". At scale(2) it scrolls at double speed. It should also divide by the client-to-layout ratio (`r.width / dims.width`, and the same for height), which `velocity()` already has in hand.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useEdgePan.ts
- size: line
- cause: client px treated as layout px
- confidence: likely

## A partial `actions` entry that warns nothing once never warns again
- where: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts:126 (applyActionsProp)
- scenario: `actions={{ foo: { label: 'X' } }}`, and on the first apply nothing has registered `foo` yet. `warnedIds.add('foo')` runs before the microtask check. The microtask finds `foo` registered (a tool's action) and stays silent, but the id is already marked warned. Later the tool goes away, so the partial entry names nothing and is silently dropped, with no warning. The id should be marked warned only when the warning is actually printed, inside the microtask.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts
- size: line
- cause: dedup flag set before the check it guards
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

<!-- done: 2 findings, files read: 24 -->
