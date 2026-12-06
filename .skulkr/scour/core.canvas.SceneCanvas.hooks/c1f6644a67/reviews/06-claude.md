## A departing node whose parent leaves during its glide is drawn at its local pose as if it were world
- where: packages/core/src/canvas/SceneCanvas/useDepartureGhostLayer.ts:137 (draw, leaving.flatMap)
- scenario: delete a child of a translated group with `poseTransition exit` on, then delete the group before the child's glide ends. `parent` resolves to `null` because `sc.get(removal.parent)` is gone, so `parentFrame` is null and `world = pose`, which is the child's pose in the group's frame. For the rest of the glide the ghost jumps to the world origin offset by its local pose, when it should stay where it was last drawn (in the departed parent's last frame).
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useDepartureGhostLayer.ts, packages/core/src/animation/departures.ts
- size: function
- cause: parent frame read only from the live scene
- confidence: likely

## `defaultActiveTool` naming a preset tool the canvas left out throws instead of falling back
- where: packages/core/src/canvas/SceneCanvas/useCanvasTools.ts:107 (useCanvasTools)
- scenario: `features` brings a preset with an insert tool such as `rect`, the canvas's `insertNodeFactories` don't build that kind, and `defaultActiveTool="rect"`. `resolveToolRegistry` drops the tool with a dev warning (`insertsNothing`), then `useTools` throws `useTools: active "rect" not in registry` on mount. The canvas crashes over a tool it chose to omit by itself. It should fall back to `select`/none as it does with no `defaultActiveTool`, or warn.
- evidence: read (useTools throws at packages/routing/src/tools/useTools.ts:181)
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useCanvasTools.ts
- size: line
- cause: active id not checked against the resolved registry
- confidence: likely

## The magnification check warns again and grows its key set for every distinct size during a resize
- where: packages/core/src/canvas/SceneCanvas/useMagnificationCheck.ts:22 (check)
- scenario: in dev, a container drawing its children at an undeclared magnification gets resized by drag with pauses. Each settle gives a new `drawn` size, so the key is new, another warning prints, and `warned` gains an entry it never drops for the canvas's lifetime. The result is a stream of warnings for one defect and a set with no bound. Keying on the container (and `declared`) would give one warning per container.
- evidence: read
- severity: low
- size: line
- cause: dedupe key includes a continuously varying value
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

<!-- done: 3 findings, files read: 24 -->
