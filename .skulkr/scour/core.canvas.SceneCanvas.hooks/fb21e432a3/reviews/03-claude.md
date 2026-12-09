## `actions` prop merges onto the registry's resolved view, not the registered descriptor, so tunings and the last-operation wrapper are baked in and the override is stale on every registry change
- where: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts:134 (applyActionsProp), :87 (isStale)
- scenario: `<SceneCanvas actions={{ insert: { label: 'Add' } }}>` where `insert` has a `params` form (or any `tune`/tool-option tuning or binding override is held for it). `reg.list()` returns `ActionsProvider.tuned(a)`: a copy put through `tuneAction`, `overrideActionBindings` and `lastOperation.wrap`, which for an action with `params` and an invoker always makes a new object with a wrapped invoker (packages/routing/src/interactions/actions/lastOperation.ts:255, ActionsProvider.tsx:113). `existing` is that copy, so `merged = { ...existing, ...rest }` registers a descriptor that already carries the tunings and a wrapped invoker; resolving it tunes and wraps it again (an ongoing invoker wrapped twice by `runsInvoker`, a tuning that should have been released still frozen into the merge after its owner lets go). `heldAt(reg, slotId, existing)` compares the reflection's raw values to the copy, so it never matches and `bases` is never set. And `isStale` compares `byId.get(slotId)` (again a fresh tuned/wrapped copy) to `mine`, which is never identical, so every registry notification, from any canvas or tool sharing the registry, releases and re-registers the override. Expected: merge onto the descriptor registered for the id (the reflection's live entry), and compare staleness against that.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts
- size: function
- cause: resolved (tuned, wrapped) view used as merge base and identity
- confidence: likely

## A partial `actions` entry that resolves on the microtask is never warned about again
- where: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts:120 (applyActionsProp)
- scenario: `actions={{ foo: { label: 'X' } }}` where `foo` registers in the same commit. `warnedIds.add(slotId)` runs before the microtask check, which finds `foo` and stays silent, yet the id stays in `warnedIds`. If `foo` later stops being registered (a preset or tool removed from the canvas), the re-apply finds no default and the partial silently does nothing, with no warning. Expected: mark the id warned only when the warning is actually given.
- evidence: read
- severity: low
- size: line
- cause: warned-set marked before the warning fires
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
