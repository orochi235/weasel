# Findings: core.canvas.SceneCanvas.part2_1

## Edge-pan scroll speed is off by any ancestor CSS scale: client-px speed is applied as layout px
- where: packages/core/src/canvas/SceneCanvas/useEdgePan.ts:131 (edgePan.frame)
- scenario: A canvas inside a `transform: scale(0.5)` ancestor, with the pointer held past the right edge. `velocity` measures the zone in client px (`getBoundingClientRect`, `clientX`), which is correct for the screen band. `frame` then divides the speed by `view.scale`, which maps world units to layout px, not client px. So the content moves `speed` layout px a second, which is `0.5 × speed` screen px. At `scale(2)` it moves at twice the speed. `EdgePanOptions.speed` promises screen pixels a second. Dividing by `view.scale × (r.width / dims.width)` gives screen px; this code already has `r` and `dims` in hand.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useEdgePan.ts
- size: line
- cause: client and layout pixel spaces mixed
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

<!-- done: 1 findings, files read: 24 -->
