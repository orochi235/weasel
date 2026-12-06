## Preview ghost drops the copies a previewed container draws of its own children
- where: packages/core/src/canvas/SceneCanvas/usePreviewGhostLayer.ts:97 (drawEntry)
- scenario: drag or resize a group with `copiesFromPose` (a symmetry/repeat group). Its committed subtree is hidden as a preview id, and `drawEntry` draws its children once, clipped, with no copies. `copiesAbove(sc, root.node.id, …)` (line 147) adds only the copies of the root's *ancestors*, because `copiesAbove` starts at the parent (`copiesAbove.ts:35`). So for the whole gesture every copy of the group's content disappears and only the authored instance shows. `buildSceneTree.visitBelow` (`buildSceneTree.ts:200-205`) and the departure ghost (`useDepartureGhostLayer.ts:105`, `copied(r.node.copiesFromPose?.(pose, r.node) …)`) both draw them. The preview should push `content` again under each `effNode.copiesFromPose?.(entry.pose, effNode)` transform, enclosing the clip, as the departure layer does.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/usePreviewGhostLayer.ts
- size: line
- cause: container's own copies not walked in the ghost tree
- confidence: likely

## A patch tool replacing a preset's unbuildable own tool warns that it is left out, and lands last instead of in place
- where: packages/core/src/canvas/SceneCanvas/toolRegistry.ts:66 (resolveToolRegistry)
- scenario: a preset brings own tool `t` that inserts a kind no factory builds, and the consumer passes `tools={{ t: myTool }}` to replace it. The own-tools loop runs `insertsNothing` on the preset's tool (not the patch's), warns in dev "tool "t" is left out: no insert factory … builds the kind it inserts", and skips it. The patch loop then appends `myTool` at the end of the registry. The warning is false (t is mounted), and the tool lands after the other patch tools instead of where the doc says a patch tool goes ("replaces a mounted one where it stands"). The patched value should be checked first: if the patch holds a Tool for the id, use it in the own tool's slot and test that tool instead.
- evidence: read
- severity: low
- size: function
- cause: patch value not consulted before the insert-builds check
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
