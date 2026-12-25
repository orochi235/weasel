## Inset-view actions pick targets using the surface view
- where: packages/core/src/canvas/deps/nodeAtPoint.ts:25 (useNodeAtPointDepSource)
- scenario: Drag a mark in a CanvasView that omits a layer painted by the surface. The move action's drop query uses the surface's pickEvery without the inset view, so a node on that omitted layer can become the drop target. The query should use the same view and layer gate as the gesture's hit test.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useViewOwnDeps.ts, packages/core/src/canvas/SceneCanvas/useSceneStandardActions.ts
- size: design
- cause: drop picker lacks gesture view context
- confidence: sure

## Path transform followers read reparented nodes in their old frame
- where: packages/core/src/canvas/deps/pathEditCommits.ts:140 (transformOthers)
- scenario: Drop a path linked by an anchor constraint into a translated group. The move batch reparents the path and writes its pose in the destination frame. writtenBy supplies that parent, but nodeFramesOf resolves the frame from the original scene by id. The constraint extension therefore receives a displaced after-path and can write the linked path to the wrong location.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/nodeFrame.ts
- size: design
- cause: frame lookup ignores staged parent
- confidence: sure

## Keyboard context menus use the wrong camera in an inset view
- where: packages/core/src/canvas/deps/surface.ts:19 (useSurfaceDepSources)
- scenario: Focus an off-center CanvasView and press Shift+F10 with no selection. The context-menu action obtains that view's world center through its view dep, then worldToClient projects it through the surface camera and surface origin. The menu should open at the inset's center.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useViewOwnDeps.ts
- size: function
- cause: surface projection inherited by routed view
- confidence: sure

## Outline Stroke can collapse the fill it creates from a vertical line
- where: packages/core/src/canvas/deps/pathLeaf.ts:41 (storePiece)
- scenario: Use the pen to commit an exactly vertical open path, whose pose comes from boundsOfPath in penCommit.ts. Run Outline Stroke with a visible centered stroke. The stroke outline has positive width, but the default rect descriptor multiplies the source width by extentScale(0, positiveWidth), which returns 1. The renderer fits the outline into a zero-width box and loses the stroke silhouette.
- evidence: read
- severity: medium
- fix: packages/core/src/core/geometry/poseDescriptor.ts
- size: function
- cause: remapping cannot expand a zero source extent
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

<!-- done: 4 findings, files read: 16 -->
