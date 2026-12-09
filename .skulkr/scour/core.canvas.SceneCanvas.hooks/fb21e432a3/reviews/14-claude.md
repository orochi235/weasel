## Edge pan keeps a frame loop and a repeated pointer move running every frame once the limit has stopped the scroll
- where: packages/core/src/canvas/SceneCanvas/useEdgePan.ts:122 (edgePan.frame)
- scenario: `viewport.edgePan.limit` set (a rect, or `{ past }`); the user drags a node to the canvas edge and holds the pointer in the zone after the view has reached the limit. `velocity()` still answers non-null, because it reads only where the pointer is, so every frame `setView(clampView(...))` writes a view equal to the current one, `feed.repeat()` resends the held move (a dispatcher pump, which force-rerenders the host through the overlay and ghost layers' subscriptions), and `loop.request()` schedules the next frame. This goes on at display rate for as long as the pointer is held, with nothing on screen changing. It should stop requesting frames, and stop repeating the move, once the clamped view equals the view it started from, and resume when the pointer leaves the zone and comes back or the limit allows movement again.
- evidence: read
- severity: low
- size: function
- cause: velocity ignores the limit; no-op frames still reschedule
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
