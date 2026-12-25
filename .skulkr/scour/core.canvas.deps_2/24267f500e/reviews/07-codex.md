## Path followers read swapped nodes in their old parent frames
- where: packages/core/src/canvas/deps/pathEditCommits.ts:143 (transformOthers)
- scenario: Swap two path leaves across translated or rotated groups. The swap writes each pose in its destination parent's frame and the op recorder supplies the destination parent. The follower frame lookup still walks the committed parent chain, so finishTransform receives paths in the wrong world position and can update dependent geometry to the wrong location.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/nodeFrame.ts, packages/core/src/interactions/actions/poseFrame.ts
- size: design
- cause: staged pose with committed ancestry
- confidence: sure

## Keyboard context menus project through the surface camera in a nested view
- where: packages/core/src/canvas/deps/surface.ts:19 (useSurfaceDepSources)
- scenario: Focus a CanvasView with an inset rectangle or an independent camera and press Shift+F10. The context menu takes its world anchor from that view's deps but projects it with the surface camera and origin. It opens away from the selection or the center of the focused panel.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useViewOwnDeps.ts, packages/core/src/canvas/CanvasView.tsx
- size: function
- cause: missing per-view projection
- confidence: sure

## Drop target picks ignore the originating view's layer visibility
- where: packages/core/src/canvas/deps/nodeAtPoint.ts:25 (useNodeAtPointDepSource)
- scenario: Enable swap-on-drop in a CanvasView that hides a layer containing a topmost sibling over a visible sibling. The move session takes the surface nodeAtPoint and its pick runs without the originating view. The hidden sibling can win the drop even though the visible sibling is the target shown in the panel.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useViewOwnDeps.ts, packages/core/src/canvas/SceneCanvas/useSceneStandardActions.ts
- size: function
- cause: surface picker used for view-scoped drops
- confidence: sure

## Path commits convert document edits through a previewed ancestor frame
- where: packages/core/src/canvas/deps/pathEditCommits.ts:108 (reshapeOps)
- scenario: An anchor edit or linked-path update supplies a world path in document coordinates while a containing group has a temporary pose override. The edit context reads the committed group position, but reshapeOps converts the result back through the temporarily moved group. When the override clears, the stored edit is displaced by the inverse of the group's preview move.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/nodeFrame.ts
- size: function
- cause: document read paired with effective-frame write
- confidence: sure

## Insertion uses the authored pose of a derived container frame
- where: packages/core/src/canvas/deps/insertSite.ts:39 (siteIn)
- scenario: A frame-defining group derives its position from another node through the documented derivePose dependency API. Insert into the displayed group after the source moves it. The new node is localized through the group's authored position, then rendered through its derived position, shifting it away from the insertion point.
- evidence: read
- severity: medium
- size: function
- cause: authored pose used for displayed frame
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

<!-- done: 5 findings, files read: 16 -->
