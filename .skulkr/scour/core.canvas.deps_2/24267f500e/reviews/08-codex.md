## Transform followers see the old parent frame on a reparenting drop
- where: packages/core/src/canvas/deps/pathEditCommits.ts:146 (transformOthers)
- scenario: Move a root-level path into a frame-defining group translated by 100 px using reparent-on-drop. The move batch records the path's destination-local pose and its new parent in writtenBy. nodeAfter passes the new pose to nodeFramesOf, which still resolves ancestry through the live scene and treats the former root's local coordinates as world coordinates. A finishTransform extension that positions a companion path from ctx.path writes it 100 px away from the committed source.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/nodeFrame.ts, packages/core/src/interactions/actions/poseFrame.ts
- size: function
- cause: post-batch pose composed through pre-batch ancestry
- confidence: sure

## Snap probes use the root camera to measure screen-sized ink in a child view
- where: packages/core/src/canvas/deps/snap.ts:94 (useSnapDepSource)
- scenario: Start a move in a CanvasView zoomed to 2× while the root camera is at 1×. For a mark with a screen-space stroke, the boxes supplied to the snap session come from the root ViewApi in useSceneStandardActions. inkBoxes converts the stroke to world extents using that root scale. The snap session uses the child camera for reach but can align the wrong ink edge because its probe measures a wider stroke than the child view draws.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/useSceneStandardActions.ts
- size: function
- cause: snap box factory and snap reach resolve different cameras
- confidence: sure

## Keyboard context menus use root coordinates when invoked from a child view
- where: packages/core/src/canvas/deps/surface.ts:19 (useSurfaceDepSources)
- scenario: Focus an inset CanvasView with a camera different from the root and press Shift+F10. The context menu gets its world anchor from the selection or the active child's view center. The child's dispatch deps override view but inherit worldToClient, which projects through the root camera and root canvas origin. The menu opens at the root projection instead of at the anchor shown in the inset.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useViewOwnDeps.ts, packages/core/src/canvas/CanvasView.tsx
- size: function
- cause: coordinate converter remains bound to the root camera and origin
- confidence: sure

## Files read

packages/core/src/canvas/deps/insertSite.ts
packages/core/src/canvas/deps/inspection.ts
packages/core/src/canvas/deps/kitSettings.ts
packages/core/src/canvas/deps/layout.ts
packages/core/src/canvas/deps/modeDefaultTool.ts
packages/core/src/canvas/deps/nodeAtPoint.ts
packages/core/src/canvas/deps/operands.ts
packages/core/src/canvas/deps/pathEditCommits.ts
packages/core/src/canvas/deps/pathLeaf.ts
packages/core/src/canvas/deps/poseDescriptor.ts
packages/core/src/canvas/deps/previewPaths.ts
packages/core/src/canvas/deps/selectionSnapshot.ts
packages/core/src/canvas/deps/snap.ts
packages/core/src/canvas/deps/surface.ts
packages/core/src/canvas/deps/transformFollowers.ts
packages/core/src/canvas/deps/view.ts

<!-- done: 3 findings, files read: 16 -->
