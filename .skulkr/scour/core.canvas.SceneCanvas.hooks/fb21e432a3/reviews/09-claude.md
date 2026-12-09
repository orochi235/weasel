## `defaultActiveTool` naming a tool the canvas left out warns for a preset's own tool but throws for a built-in
- where: packages/core/src/canvas/SceneCanvas/useCanvasTools.ts:168 (seedOf)
- scenario: `<SceneCanvas features={[presets.draw]} tools={{ rect: false }} defaultActiveTool="rect">` warns "left out of this canvas's tools; starting without it" and mounts. `<SceneCanvas tools={{ hand: false }} defaultActiveTool="hand">`, or `defaultActiveTool="hand"` with no `defaultTools` asking for `hand`, passes `'hand'` straight to `useTools`, which throws `useTools: active "hand" not in registry` (packages/routing/src/tools/useTools.ts:181) and the canvas fails to mount. Both cases ask the same thing, "defaultActiveTool names a tool this canvas does not mount", and get two different answers. The guard only covers ids in `presetOwnTools(enabled)`.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useCanvasTools.ts
- size: function
- cause: seed guard limited to preset own tools
- confidence: likely

## Edge-pan speed is off by any ancestor CSS scale
- where: packages/core/src/canvas/SceneCanvas/useEdgePan.ts:117 (edgePan.velocity / frame)
- scenario: the canvas sits under `transform: scale(2)`, so `getBoundingClientRect()` is twice `layoutSize()`. `velocity` measures the zone and speed in client px. `frame` then converts the speed to world units with `/ view.scale`, but `view.scale` maps world to *layout* px. So the scroll runs at 2× the documented `speed` "screen pixels a second" (0.5× under `scale(0.5)`). `layoutSize` is documented as "before any ancestor's transform", yet it is used only for `dims` and never to rescale the velocity.
- evidence: read
- severity: low
- size: line
- cause: client-px velocity divided by layout-px view scale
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
