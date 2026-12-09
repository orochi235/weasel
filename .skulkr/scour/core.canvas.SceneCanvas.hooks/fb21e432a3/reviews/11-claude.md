## Removing a superseded addView handle removes its successor when the re-add reused the same props object
- where: packages/core/src/canvas/SceneCanvas/useSceneCanvasHandle.ts:31 (useAddedViews, addView → remove)
- scenario: a consumer adds a module-level `PIP` props constant twice, `const a = api.addView(PIP); const b = api.addView(PIP);`, then calls `a.remove()`. `owners.get(PIP) === PIP` holds for the stale handle too, so it deletes the owner entry and `filter((v) => v !== PIP)` drops the live view. `b` then draws `[]`, and `b.remove()` does nothing. The `owners` map exists so that a handle a re-add replaced "neither draws nor removes its successor", but ownership is keyed by props identity, not by handle, so a re-add with the same object defeats it. Ownership should be held by a per-call token, such as the handle object or a counter.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useSceneCanvasHandle.ts
- size: function
- cause: ownership keyed on props identity rather than per add
- confidence: sure

## A partial `actions` entry whose target later disappears is never warned about
- where: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts:132 (applyActionsProp)
- scenario: `actions={{ marquee: { label: 'Box' } }}` while a tool registers `marquee`. On the first apply the entry has no target yet, so `warnedIds.add('marquee')` runs before the microtask finds the action registered and stays silent. Later the tool is dropped (`defaultTools` changes). `isStale` sees the merged descriptor gone and re-applies; `existing` is now undefined, but `warnedIds.has('marquee')` is already true, so the "partial Action but no default with this id" warning never fires and the override silently does nothing. The id should only be recorded as warned once the microtask actually warns.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts
- size: line
- cause: warned flag set before the check that decides to warn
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
