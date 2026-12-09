## Two canvases sharing an actions registry that both merge onto one id re-apply against each other on every registry change
- where: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts:99 (isStale)
- scenario: two `<SceneCanvas>` under one `<ActionsProvider>`, each with `actions={{ select: { label: '…' } }}` (a partial merge). A merges onto the default → `mA`; B merges onto `mA` → `mB` (base `mA`). A's `isStale` sees the top `mB !== mA` and re-applies: it releases `mA` (under `mB`) and merges onto `mB` → `mA2`, which carries B's fields. Registering `mA2` notifies B, whose top is now `mA2` and whose base is gone, so B re-applies onto `mA2`, and so on. A's `applying` guard stops the recursion inside one notification, but the pair is left with each one's live descriptor not on top. So the next unrelated registry change (any tool or contribution registering) starts the swap again, and each merged descriptor holds fields from the other canvas's merge after that canvas has released its own. The module doc promises the opposite: a sibling sharing the registry keeps its own state. It should treat a descriptor another resolver stacked on top of its own as "not mine to fix", not as stale.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts
- size: function
- cause: staleness test is "my descriptor is on top", which two resolvers can't both meet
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
