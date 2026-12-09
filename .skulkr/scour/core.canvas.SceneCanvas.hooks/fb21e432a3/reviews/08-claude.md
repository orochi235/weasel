## A preset's own tool lands among the built-ins or in preset order depending on whether a preset build offered it
- where: packages/core/src/canvas/SceneCanvas/toolRegistry.ts:59 (resolveToolRegistry)
- scenario: a preset's own tool `rect` asked for with `tools={{ rect: true }}`. When a preset's `build` offers `rect` (so `args.offered` holds it), the first loop's `ids` include it, `patched === true` makes it `asked`, and `setOwn(registry, 'rect', …)` places it among the built-ins, ahead of tools from earlier presets. When no build offers it, the first loop skips it (`!Object.hasOwn(offered, id)`) and the own-tools loop places it in preset order. The same request gives two palette orders, and the docstring promises the second ("then the presets' own tools in preset order"). The comment at line 76 covers only the `defaultTools` case.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/toolRegistry.ts
- size: line
- cause: first loop iterates own-tool ids that come in through `args.offered`
- confidence: likely

## A partial `actions` entry checked once is never warned about again
- where: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts:132 (applyActionsProp)
- scenario: `actions={{ 'viewport.x': { label: 'Zoom' } }}` where the default registers after the resolver's effect. The first apply takes the `!existing` branch, adds `slotId` to `warnedIds` and queues the microtask, which finds the action and stays quiet. Later a config change unregisters that default for good. The resolver reapplies, but `warnedIds.has(slotId)` is already true, so no check is queued: the partial entry now names nothing and no warning is ever given. `warnedIds` outlives the effect (line 34), so the slot is marked "warned" when nothing was ever warned.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts
- size: line
- cause: dedupe key added before the warning is known to fire
- confidence: sure

## Edge pan keeps a frame loop and a repeated pointer move running while the limit stops the view
- where: packages/core/src/canvas/SceneCanvas/useEdgePan.ts:128 (edgePan.frame)
- scenario: `viewport={{ edgePan: { limit: { past: 0 } } }}`. The user drags a node to the canvas's edge and holds it there after the view reaches the limit. `velocity()` stays non-zero, because it reads only the pointer's place in the zone. So every frame calls `setView` with a clamped view equal to the current one, calls `feed.repeat()` (re-sending the move through the dispatcher and the action's move path), and calls `loop.request()`. That continues for as long as the button is held, though nothing can move. It should stop requesting frames, or skip the repeat, once the clamped view equals the current one.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useEdgePan.ts
- size: function
- cause: velocity ignores the limit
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

<!-- done: 3 findings, files read: 24 -->
