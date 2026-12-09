## A consumer's `tools` patch tool at a preset-own id is silently dropped by the insert-builds check, while a patch tool at any other id is never checked
- where: packages/core/src/canvas/SceneCanvas/toolRegistry.ts:69 (resolveToolRegistry)
- scenario: `features={[presets.draw]}` and `tools={{ rect: myRectTool }}`, where `myRectTool` binds `insert` with `params: { kind: 'card' }` and the consumer's own factory arrives later or under a different registration path that `insertBuilds` does not see. The second loop picks `patched` as `tool`, `insertsNothing` is true, so the id goes into `leftOut`, and the third loop skips it (`leftOut.has(id)`), so the consumer's explicit tool is never mounted (only a dev warning). The same tool under the id `myRect` is mounted unchecked. `ResolveToolRegistryArgs.insertBuilds` documents the gate for "a preset's own tool", not for a caller's replacement, so the two paths answer the same question two ways.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/toolRegistry.ts
- size: line
- cause: the insert-builds gate is applied to the patch value as well as the preset's tool
- confidence: likely

## Edge-pan speed measured in client px but converted to world through the layout-px view scale
- where: packages/core/src/canvas/SceneCanvas/useEdgePan.ts:108 (edgePan.velocity / frame)
- scenario: a canvas inside an ancestor with `transform: scale(0.5)` (a zoomed editor panel). `velocity` reads `getBoundingClientRect()` (client px, post-transform) for the zone and returns `speed` in those px, and `frame` divides by `view.scale`, which maps world to layout px (the interface itself separates `layoutSize`, "before any ancestor's transform"). So the world scrolls at twice the rate the `speed` option promises (and half at scale(2)), and the zone is half as wide in layout terms. The ratio `r.width / dims.width` would convert.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useEdgePan.ts
- size: line
- cause: client px and layout px mixed in one conversion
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
