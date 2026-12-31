## Inserting on a layer with different parallax clamps against the wrong page coordinates

- where: packages/core/src/canvas/deps/insertSite.ts:93 (insertSite)
- scenario: Draw a rectangle on a page on a locked paper layer, with an unlocked ink layer above it and a different parallax factor. After panning, the insert dep converts the new pose into the ink plane. With the pasteboard off, insertSite compares that pose against the page rectangle in the paper plane. A rectangle drawn inside the visible page can be shoved to an edge or left outside the visible page. The containment check needs both rectangles in the same plane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: page bounds and insert pose use different layer planes
- confidence: sure

## Transform previews leave nodes visible that a follower deletion removes on commit

- where: packages/core/src/canvas/deps/pathEditCommits.ts:210 (createTransformPreview)
- scenario: A path-edit extension removes a secondary node during a move. If that node has a child or a node depending on it, the delete op cascades to that node at commit. The preview emits only the extension's explicit removal id, so a dependent elsewhere in the tree can stay visible during the drag and disappear only at release.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview uses explicit removal ids rather than the delete cascade
- confidence: sure

## A path-edit follower reads stale data previewed by an earlier transform follower

- where: packages/core/src/canvas/deps/pathEditCommits.ts:205 (createTransformPreview)
- scenario: During a move of A, an earlier transform follower previews a data-only update to B, such as replacing its editable path. A path-edit extension reads B through ctx.node or ctx.path to decide how to update C. It sees B's previous data during the drag because B has no entry in the pose map. On release the earlier follower's set-data op is included in writtenBy, so the extension sees the new path and computes a different result.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview constructs pending nodes from pose keys only
- confidence: sure

## An inset can snap to a scene layer it does not paint

- where: packages/core/src/canvas/deps/snap.ts:94 (useSnapDepSource)
- scenario: Set a CanvasView's layerVisibility to hide a notes layer while leaving that layer visible in the scene and in the outer canvas. Draw near an anchor of a notes shape from inside the inset. The snap session uses the inset camera for reach but does not carry its layer gate to target collection. The path source still indexes the notes shape, and the inset LOD lookup defaults an unvisited node to full detail. The pointer can snap to a shape the inset never paints.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/snap/sceneSession2d.ts, packages/core/src/domains/snap/detail.ts
- size: function
- cause: view camera forwarded without its layer visibility gate
- confidence: sure

## A data-only follower write makes later path followers read an underived pose at commit

- where: packages/core/src/canvas/deps/pathEditCommits.ts:155 (transformOthers)
- scenario: Move A with an earlier transform follower that changes only a metadata field on B, a derived-pose node following a separate stationary source. B can draw at x=100 while storing its fallback at x=0. When the next path-edit extension reads B through ctx.node or ctx.path, transformOthers replaces its derived pose with the recorder's stored x=0. A follower that positions another node using B's geometry commits against the wrong position even though B never stopped deriving.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recorder's stored pose replaces the derived pose on data-only writes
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
