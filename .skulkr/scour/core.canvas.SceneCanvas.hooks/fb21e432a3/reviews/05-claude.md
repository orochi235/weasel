## Two canvases sharing an actions registry that both merge onto one id re-apply each other forever
- where: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts:52 (useActionsPropResolver subscribe / isStale)
- scenario: canvases A and B share one registry, and each has `actions={{ select: { label: 'X' } }}`, a partial merge. B registers MB over default D, then A registers MA over MB. B's listener sees MA live, not MB, so it releases MB and registers MB2 over MA. A's listener then sees MB2 live, and its base MB is gone, so it re-applies over MB2, which makes B stale again, and so on. `applying` guards only a resolver's own re-entry, so the pair never settles: either an infinite synchronous loop or endless notify churn, with every descriptor folding in the other's merge. The module doc names "a sibling sharing the registry" as a supported setup.
- evidence: read (traced the stack sequence; did not confirm that `subscribe` fires synchronously inside `register`)
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts
- size: design
- cause: staleness treats another resolver's merge on top as the registry having moved
- confidence: likely

## The partial-entry warning is suppressed for good after its first check finds the id registered
- where: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts:135 (applyActionsProp)
- scenario: `actions={{ foo: { label: 'Foo' } }}` and `foo` registers late in the same commit, so the microtask finds it and stays quiet, but `warnedIds` already holds `foo`. Later the action that provides `foo` goes away (a preset is dropped, the config changes), so the partial entry merges onto nothing and silently does nothing, and the warning never fires. The id should go into the set only when the warning is actually given.
- evidence: read
- severity: low
- size: line
- cause: warned-set written before the warning decision
- confidence: sure

## defaultActiveTool warns "left out ... starting without it" under a takeover that ignores it
- where: packages/core/src/canvas/SceneCanvas/useCanvasTools.ts:128 (useCanvasTools → seedOf)
- scenario: `tools={myToolsApi}` with `defaultActiveTool="poly"`, where `poly` is a preset's own tool the internal registry left out because nothing builds its kind. `seedOf` runs before the takeover check, so it warns that the canvas is "starting without it". `useIgnoredProps` also warns that the prop is ignored. The two warnings contradict each other, and the first is misleading, because the takeover owns the active tool. `seedOf` should be skipped when `takeover` is set.
- evidence: read
- severity: low
- size: line
- cause: seed computed regardless of takeover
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
