## Outlining a rotated rect-kind line can lose its frame
- where: packages/core/src/canvas/deps/pathLeaf.ts:48 (storePiece)
- scenario: Outline a rotated zero-width leaf with a `kind: 'rect'` pose and the default automatic descriptor. The wider outline is normalized into the source's rotated frame, then `fromBounds` creates an unframed rect-kind pose. The automatic descriptor treats that new pose as a path and its rotation and transform setters return it unchanged. The resulting outline draws in the wrong position and orientation.
- evidence: read
- severity: medium
- fix: packages/core/src/core/geometry/autoPoseDescriptor.ts
- size: function
- cause: frame support changes between source and newly built pose
- confidence: sure

## A transform preview leaves cascaded deletions visible
- where: packages/core/src/canvas/deps/pathEditCommits.ts:210 (createTransformPreview)
- scenario: A path-edit extension returns a removal for a group with a child, or for a mark with a dependent. The drag preview hides only the named node while the delete op removes the entire removal closure at commit. Dependents outside the group remain visible until release even though the preview promises the same changes as the commit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview uses explicit removal ids in place of the delete closure
- confidence: sure

## A pinned insert can escape its container when its shown frame becomes singular
- where: packages/core/src/canvas/deps/insertSite.ts:89 (insertSite)
- scenario: During insert, a host previews a zero-scale transform on the chosen group through scene pose overrides. Its stored frame is still invertible, so the pinned parent passes `admitsChild`. `siteIn` then sees the singular shown frame and returns a root site without `refused`. The insert dep commits the shape at the root even though pinned inserts whose container can no longer take the shape should be refused.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pinned validation and placement read different frames
- confidence: sure

## Cascaded removal can make an extension batch write to a deleted node
- where: packages/core/src/canvas/deps/pathEditCommits.ts:89 (otherOps)
- scenario: One path-edit extension removes an auxiliary mark and a second extension patches a dependent of that mark. If the removal comes first, its delete op cascades to the dependent. The next op still writes the dependent because `otherOps` resolved both against the original scene. The scene rejects the missing-node write and the edit fails. The removal should win for the dependent as it does when both extensions directly name the same node.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: update filtering ignores the removal closure
- confidence: sure

## Last Operation snapshots omit selected path-edit marks
- where: packages/core/src/canvas/deps/selectionSnapshot.ts:18 (useSelectionSnapshotDepSource)
- scenario: With a constraint glyph selected on the open path, take the selection snapshot for a parameterized action that selects anchors before writing its history entry. Selecting anchors clears the glyph selection. Adjusting the operation restores an empty anchor set, so the replay sees no selected constraint. The snapshot API promises to restore all selection held by the canvas.
- evidence: read
- severity: low
- fix:
- size: function
- cause: snapshot captures anchors but omits extension marks
- confidence: sure

## Showing a replacement preview without a canvas leaves the old layer attached
- where: packages/core/src/canvas/deps/previewPaths.ts:37 (createPreviewPaths)
- scenario: Show a preview on canvas A through the exported factory, then have the API getter return null while A remains mounted. Call `show` again and keep its cleanup handle. The second call returns before replacing the first preview, and its cleanup leaves A's old preview visible. The documented replacement behavior should retire the earlier show even when the new one has nowhere to draw.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing-canvas early return bypasses replacement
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

<!-- done: 6 findings, files read: 16 -->
