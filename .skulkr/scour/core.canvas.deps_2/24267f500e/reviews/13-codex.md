## Insert clamps a page descendant against the page in the wrong parallax plane
- where: packages/core/src/canvas/deps/insertSite.ts:92 (insertSite)
- scenario: With the pasteboard off, enter a group on a higher parallax layer under a page on the ordinary layer, pan the camera, and draw a rectangle visibly inside the group and page. The insert dep converts the rectangle to the group's layer plane before passing it to `local`. The page clamp compares that rectangle to the unprojected page bounds and can move it away from the pointer even though it is already visibly on the page. The clamp should compare both bounds in the destination layer's plane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: page clamp mixes layer coordinates
- confidence: sure

## A widened outline loses the frame of a rotated rect-shaped pose
- where: packages/core/src/canvas/deps/pathLeaf.ts:49 (storePiece)
- scenario: Outline a stroked vertical open path with a zero-width `kind: 'rect'` pose rotated by 45 degrees on a canvas using its default pose descriptor. The outline has width in the source's unrotated frame. `storePiece` inverse-rotates the outline, then the widening path builds a bare rect through `AUTO_POSE_DESCRIPTOR.fromBounds`. The descriptor's `withRotation` treats that bare rect as a path and returns it as-is. The stored outline displays upright instead of following the original stroke. The same dispatch drops a shear when restoring it through `withTransform`.
- evidence: read
- severity: medium
- fix: packages/core/src/core/geometry/autoPoseDescriptor.ts
- size: function
- cause: rebuilding from bounds changes descriptor dispatch
- confidence: sure

## Transform preview ignores earlier followers' data-only changes
- where: packages/core/src/canvas/deps/pathEditCommits.ts:203 (createTransformPreview)
- scenario: Register a transform follower before path edit that only updates a related node's data, such as its editable path. Have a path-edit extension recalculate another node from that path during `finishTransform`. The preview receives the related node in the data map alone and reads its old data. On release, `writtenBy` includes the earlier follower's data-only op, so the calculation reads the new path and the result jumps. Both passes should read the same changed data.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending nodes collected exclusively from pose keys
- confidence: sure

## Transform preview leaves nodes removed by a dependency cascade visible
- where: packages/core/src/canvas/deps/pathEditCommits.ts:210 (createTransformPreview)
- scenario: A path-edit extension returns a documented `PathEditOtherRemoval` for a related mark during a transform. A separate root mark lists that mark in `dependsOn` and draws from its own stored geometry. The preview publishes a hidden override for the explicitly removed mark only, so the separate root stays visible until release. The delete op removes both marks through the scene's removal closure. The preview should hide both.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview reports explicit removal ids instead of the deletion closure
- confidence: sure

## A cascaded deletion can make a path edit try to update a node it already removed
- where: packages/core/src/canvas/deps/pathEditCommits.ts:89 (otherOps)
- scenario: One path-edit extension requests removal of a related mark, and a second extension returns a data patch for a different mark that depends on it. When the removal comes first, `otherOps` builds both ops against the original scene. The delete cascades to the dependent, then `setData` calls `scene.update` for the now-missing node and throws. The edit should apply the deletion without trying to update any node it removes. Reversing the extension order currently avoids that missing-node write.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: op generation does not account for cascading removals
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
