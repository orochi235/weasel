## `defaultActiveTool` naming a tool the registry left out throws for a built-in but warns for a preset's own tool
- where: packages/core/src/canvas/SceneCanvas/useCanvasTools.ts:159 (seedOf)
- scenario: `<SceneCanvas defaultTools={['hand']} tools={{ hand: false }} defaultActiveTool="hand">` (or any `defaultActiveTool` naming a built-in that `tools[id] = false` drops). `seedOf` passes the id through, because it only forgives ids in `presetOwnTools(enabled)`, and `useTools` throws `useTools: active "hand" not in registry` on mount, which crashes the canvas. The same situation for a preset's own tool that `tools[id] = false` or the insert check leaves out gets a dev warning and a canvas that starts without it. One question, whether a left-out `defaultActiveTool` is fatal, gets two answers depending on where the tool came from.
- evidence: read (useTools.ts:181 throws on an initial active id the registry lacks)
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useCanvasTools.ts
- size: line
- cause: left-out check covers only preset own tools
- confidence: likely

## The partial-action warning is used up even when the microtask finds the id registered
- where: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts:136 (applyActionsProp)
- scenario: `actions={{ 'viewport.zoom': { label: 'Zoom' } }}` where the default registers in the same commit. On first apply no default exists yet, so `warnedIds.add(slotId)` runs and the microtask then finds the action and stays silent. Later the default goes away (a preset or viewport config change) while the partial entry remains, so the partial now names nothing. The resolver reapplies, but `warnedIds.has(slotId)` is already true, so the missing-default warning never fires.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts
- size: line
- cause: warned flag set before the warning is confirmed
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
