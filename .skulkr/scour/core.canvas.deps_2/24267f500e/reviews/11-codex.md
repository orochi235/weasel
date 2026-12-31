## Inserting a rotated shape can leave it completely off its page with the pasteboard disabled
- where: packages/core/src/canvas/deps/insertSite.ts:52 (ontoPage)
- scenario: A custom insert factory returns a pose with x=-30, y=30, width=40, height=4 and rotation π/2 on a page starting at x=0. The unrotated box overlaps the page, so the insert keeps the pose even though the drawn shape spans x=-12 to -8 and is clipped out. Placement should shift the drawn shape onto the page.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: page overlap measured in the untransformed pose box
- confidence: sure

## Stored outline pieces can lose the frame of a rect-path pose
- where: packages/core/src/canvas/deps/pathLeaf.ts:49 (storePiece)
- scenario: Create an outline from a zero-width leaf whose pose is a rect with a rotation and a shear, using the default auto descriptor. The outline widens the source. The piece is computed in the inverse frame, then fromBounds returns an unframed rect path. The auto descriptor's withTransform and withRotation both return that rect path unchanged, so the inserted outline draws with the wrong shape and position. The piece should retain the frame or bake it into the path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frame writers checked on the source pose but applied to a different pose variant
- confidence: sure

## Path transform preview drops earlier followers' data-only writes
- where: packages/core/src/canvas/deps/pathEditCommits.ts:202 (createTransformPreview)
- scenario: A transform follower previews a change to a linked path's data, such as its constraints or data.path, without changing its pose. A later path edit extension reads that linked node during finishTransform. Commit sees the data-only setData in writtenBy, but the drag builds its pending map only from posed ids, so the same extension sees the old geometry or constraints during preview. It should see the earlier follower's write in both cases.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending transform entries enumerated only by pose
- confidence: sure

## A path transform's removal preview omits dependent nodes that the commit deletes
- where: packages/core/src/canvas/deps/pathEditCommits.ts:210 (createTransformPreview)
- scenario: A finishTransform extension returns a documented removal for a mark with a separate visible mark that depends on it. The drag only hides the named mark. On release, createDeleteOp removes both by the scene's removal closure. The dependent should disappear during preview too.
- evidence: read
- severity: low
- fix:
- size: function
- cause: preview uses explicit removal ids instead of the delete cascade
- confidence: sure

## A required companion reshape can be discarded while the main edit commits
- where: packages/core/src/canvas/deps/pathEditCommits.ts:93 (otherOps)
- scenario: A finishEdit or finishTransform extension returns a new path for an unlocked companion inside a flattened group. Its world path can be read, but its frame cannot be inverted to store the new geometry. reshapeOps returns an empty list and otherOps treats that as success, so the primary edit can commit without the companion change the extension required. The edit should be refused when a required companion write cannot be stored.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/editAnchors.ts
- size: function
- cause: failed companion reshape represented as a successful empty batch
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
