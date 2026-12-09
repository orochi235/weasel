## A partial `actions` entry for an action that registers in a later commit warns that it names nothing, though the resolver applies it once it registers
- where: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts:126 (applyActionsProp)
- scenario: `actions={{ 'pen.close': { label: 'Close path' } }}` on a canvas whose tool or contribution owning `pen.close` mounts after the first commit (a `tools` patch or `features` change, a contribution added later). The microtask check runs after the first commit's effects, finds no `pen.close`, and warns "is a partial Action but no default with this id exists. Pass a complete {label, invoker} descriptor." When the action registers, the `reg.subscribe` path (`isStale` → `apply`) merges the entry correctly, so the warning was false. The reverse also holds: `warnedIds.add(slotId)` runs before the check, so an id that was present at the check but later goes away never warns. The module's own doc says late registration is the supported case ("an action registered after them … would otherwise … miss a partial entry naming it").
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts
- size: function
- cause: one-shot microtask check stands in for "never registers"
- confidence: likely

## Edge-pan speed is measured in client px but converted to world units with the layout-px scale, so a CSS-scaled canvas scrolls at the wrong speed
- where: packages/core/src/canvas/SceneCanvas/useEdgePan.ts:115 (edgePan.velocity) and :131 (edgePan.frame)
- scenario: a canvas inside an ancestor with `transform: scale(0.5)`. `velocity` measures the zone from `getBoundingClientRect()` (client px, after the transform) and returns `speed` in those px. `frame` then divides by `view.scale`, which maps world units to layout px (before the transform, as `layoutSize` says). The content moves at `speed * 0.5` screen px a second instead of `speed`, and at 2× under `scale(2)`. The `speed` option is documented as "screen pixels a second". `layoutSize` is already passed in, so `r.width / dims.width` gives the factor needed to convert.
- evidence: read
- severity: low
- size: line
- cause: client-px velocity divided by layout-px scale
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
