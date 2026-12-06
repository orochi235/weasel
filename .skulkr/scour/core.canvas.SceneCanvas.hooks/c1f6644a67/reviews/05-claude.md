## A `defaultActiveTool` naming a preset tool that `insertsNothing` drops crashes the canvas instead of falling back
- where: packages/core/src/canvas/SceneCanvas/useCanvasTools.ts:123 (useCanvasTools)
- scenario: a preset brings an own tool (e.g. `rect`) whose `insert` binding names a kind no factory on this canvas builds; `resolveToolRegistry` (toolRegistry.ts:72-80) leaves it out with a dev-only warning. With `defaultActiveTool="rect"`, `useTools` is handed `active: 'rect'` against a registry without it and throws `useTools: active "rect" not in registry` (routing/src/tools/useTools.ts:181), so the whole canvas fails to mount — in production with no prior warning. The canvas itself removed the tool, so it should fall back (to `select` / null) or warn, not throw.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/useCanvasTools.ts
- size: line
- cause: active seed not checked against the registry the canvas pruned
- confidence: likely

## A complete action keyed only by its slot (no `id` field) is treated as a partial and never registered
- where: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts:124 (applyActionsProp, isFull)
- scenario: `actions={{ zoomFit: { label: 'Fit', invoker } }}` — the module doc says the slot key wins over an entry's `id`, and the full branch rewrites `id` to the slot anyway (`{ ...entry, id: slotId }`), but `isFull` requires `typeof e.id === 'string'`, so with no default named `zoomFit` the entry falls into the partial branch: nothing is registered and the dev warning asks for an `id` the resolver then ignores. Should count `label` + `invoker` as full and take the id from the slot.
- evidence: read
- severity: low
- size: line
- cause: fullness test checks a field the slot key overrides
- confidence: sure

## Files read
packages/core/src/canvas/SceneCanvas/toolProps.ts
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
packages/core/src/canvas/SceneCanvas/usePresetTraits.ts
packages/core/src/canvas/SceneCanvas/usePreviewGhostLayer.ts
packages/core/src/canvas/SceneCanvas/useSceneCanvasHandle.ts

<!-- done: 2 findings, files read: 24 -->
