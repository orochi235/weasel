## Preview ghost drops the copies a dragged container draws of its own children
- where: packages/core/src/canvas/SceneCanvas/usePreviewGhostLayer.ts:107 (drawEntry)
- scenario: drag (or resize) a container whose `copiesFromPose` returns transforms (a repeat/array group). `buildSceneTree.visitBelow` (buildSceneTree.ts:200-205) draws the children once as authored and again under each copy, and `useDepartureGhostLayer`'s `draw` does the same (`copied(r.node.copiesFromPose?.(pose, r.node) ?? [], content)`). `drawEntry` here draws `kids` once and never calls `copiesFromPose`, so while the gesture runs the ghost shows a single set of children where the committed paint (hidden by `previewIds`) showed every copy: the copies vanish for the gesture's length. The same question, how a container's copies of its children paint, is answered two ways in two layers.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/usePreviewGhostLayer.ts
- size: line
- cause: copiesFromPose omitted in preview walk
- confidence: likely

## A complete new action keyed by its slot but with no `id` field is rejected as partial
- where: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts:123 (applyActionsProp, isFull)
- scenario: `actions={{ myAction: { label: 'Go', invoker } }}` with no default `myAction`. The module doc says the slot key wins over an entry's `id`, and the code rewrites `id` to the slot key when registering, but `isFull` requires `typeof e.id === 'string'`, so this entry is treated as partial: it is never registered, and the microtask warns "is a partial Action … Pass a complete {id, label, invoker}". The slot key already supplies the id; the check should read `label` and `invoker` only.
- evidence: read
- severity: low
- size: line
- cause: isFull checks the id the slot supplies
- confidence: sure

## Magnification check's warned set grows with every new drawn size
- where: packages/core/src/canvas/SceneCanvas/useMagnificationCheck.ts:20 (useMagnificationCheck)
- scenario: in development, resizing a container whose transform scales its children undeclared settles at a new `drawn` size each time; each settle adds a fresh `${id}:${size}:${declared}` key (and a fresh warning) to `warned`, which lives for the scene's life with no bound. Dev only.
- evidence: read
- severity: low
- size: line
- cause: unbounded dedupe set keyed by size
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

<!-- done: 3 findings, files read: 24 -->
