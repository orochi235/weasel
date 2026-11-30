## Preview ghost drops a container's own copies of its children, so a symmetry/repeat group's copies vanish mid-gesture
- where: packages/core/src/canvas/SceneCanvas/usePreviewGhostLayer.ts:107 (drawEntry)
- scenario: a group with `copiesFromPose` (a symmetry group drawing its children N times) is moved, resized or has a child dragged. The previewed ids are hidden from committed paint (`previewIdsExtra`), and `drawEntry` draws `kids` once, under the clip only. It never applies `effNode.copiesFromPose(entry.pose, effNode)`. So for the whole gesture only the original instance of the children shows. `buildSceneTree.ts:200-205` draws every copy of a container's children, and the departure ghost (`useDepartureGhostLayer.ts:105`) pushes `copied(r.node.copiesFromPose?.(pose, r.node) ?? [], content)`. The preview should do the same: push the clipped content again under each copy's transform, at the previewed pose.
- evidence: read (compared with buildSceneTree.ts:200 and useDepartureGhostLayer.ts:105)
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/usePreviewGhostLayer.ts
- size: line
- cause: the copies step that the scene tree and the departure ghost both take is missing here
- confidence: likely

## A merge in `actions` built on an ancestor registry's descriptor never refreshes when that descriptor is replaced
- where: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts:146 (applyActionsProp) / :97 (isStale)
- scenario: `actions={{ move: { label: 'Drag' } }}` on a canvas whose registry inherits `move` from an outer `<ActionsProvider>`. The merge `{...existing, ...rest}` is registered locally. `bases` records `existing` only when `heldAt` the own node, which an ancestor's descriptor is not. Later the ancestor re-registers `move` with a new invoker or params, say after a config change. Locally `byId.get('move')` is still `merged`, which shadows the ancestor's new descriptor, and no base is tracked, so `isStale` returns false. The canvas keeps running the old snapshot of the ancestor's invoker until it unmounts. The resolver's own doc (lines 23-28) says it re-applies when an action registered later would leave a merge stale.
- evidence: read
- severity: low
- size: function
- cause: base tracked only at the own node
- confidence: likely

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
