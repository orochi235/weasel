## Two `addView` calls with the same props object share one ownership slot, so either handle's `remove` takes the other's view down
- where: packages/core/src/canvas/SceneCanvas/useSceneCanvasHandle.ts:23 (useAddedViews / addView)
- scenario: two callers `addView(VIEW)` with one module-level `VIEW` props object (for example, two panels showing the same minimap view). `owners` maps `VIEW.id` to `VIEW` for both handles. The first caller's `handle.remove()` passes `owners.current.get(id) === props`, deletes the owner, and filters `v !== props` out of `views`. The second caller's view vanishes and its `handle.draw` returns `[]` from then on, though it never removed anything. Each handle should own only its own add, so the second view stays until its own `remove()`. The "a handle a re-add replaced neither draws nor removes its successor" guard tests ownership by props identity, and the same object re-added defeats it.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useSceneCanvasHandle.ts
- size: function
- cause: ownership keyed on props identity, not per-handle token
- confidence: sure

## `actions` partial-entry warning fires falsely when the default it names registers in a later commit
- where: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts:125 (applyActionsProp)
- scenario: `actions={{ someToolAction: { label: 'X' } }}` names an action registered by a contribution that is installed only after the canvas handle is `ready`, or one registered after a viewport config change, either of which lands in a commit after the resolver's first effect. The check `queueMicrotask(() => reg.list().some(...))` runs after the first commit's effects and finds no action, so it warns "is a partial Action but no default with this id exists". Moments later the subscription re-applies the merge correctly. The warning is false, and `warnedIds` then suppresses any later true one for that slot. The microtask only covers registrations made in the same commit.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts
- size: function
- cause: one-microtask grace period for late registration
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
