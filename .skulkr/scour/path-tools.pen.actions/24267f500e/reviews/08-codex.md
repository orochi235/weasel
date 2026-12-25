## Double-clicking near a distinct last anchor drops the intended finishing anchor
- where: packages/path-tools/src/pen/penActions.ts:149 (takeBackDoubleClick)
- scenario: With snapping off, click (0,0) and (40,0), then double-click at (40,6) at unit zoom with the default 8 px close radius. The second click's duplicate is removed correctly, but the first click's distinct anchor is also removed because it is near (40,0). The committed path loses the user's short final segment. The documented duplicate removal applies to double-clicking the anchor already last.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penActions.ts
- size: function
- cause: proximity used as proof of a duplicate anchor
- confidence: sure

## A drag join connects to the old position of a moved endpoint
- where: packages/path-tools/src/pen/penJoin.ts:55 (commitJoin)
- scenario: Start a join drag on the first anchor of another open path, then move that target path through scene operations before releasing. The release reads the new target subpath and appends its tail after dropping its first anchor, but the joint remains at the press-time position. The splice distorts the target's first segment and deletes the target node. A stale endpoint should invalidate the join or be reconciled before combining the geometry.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penJoin.ts
- size: function
- cause: stale endpoint position survives target refresh
- confidence: sure

## Continuing a path overwrites concurrent corner and fill-rule edits
- where: packages/path-tools/src/pen/penContinuation.ts:36 (refreshContinuation)
- scenario: Pick up an endpoint, then update the original node's corner radius or path fill rule while drawing. These updates can keep its commands and coordinates identical. Finish the extension. The refresh returns early and the tracked write uses the pickup snapshot, so it writes back the old corner or fill rule alongside the new geometry. The continuation should carry the latest path metadata into the write.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penContinuation.ts
- size: function
- cause: geometry-only equality skips metadata refresh
- confidence: sure

## The close preview omits the first anchor's incoming handle
- where: packages/path-tools/src/pen/penPreviewLayer.ts:170 (penPreviewCommands)
- scenario: Drag out handles on the first anchor, click two other anchors, then hover over the first with the close hint active. The rubber band uses only the last anchor's outgoing handle, so it can show a straight edge. Clicking commits a cubic through the first anchor's incoming handle. The close preview should show the curve that the click will commit.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penPreviewLayer.ts
- size: function
- cause: close preview uses an ordinary rubber-band segment
- confidence: sure

## A refused insertion clears the finished pen draft
- where: packages/path-tools/src/pen/penCommit.ts:37 (commitPen)
- scenario: Supply a custom path node factory through SceneCanvas and have it decline an insertion. The insert dep returns null. Pressing Enter after drawing several anchors clears the draft anyway, leaving no node and no draft to finish again. The join route already preserves the draft when its insertion is refused.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penActions.ts, packages/path-tools/src/pen/penCommit.ts, packages/path-tools/src/pen/penJoin.ts
- size: function
- cause: insertion result ignored
- confidence: sure

## A stale continuation can consume a different subpath at the same index
- where: packages/path-tools/src/pen/penContinuation.ts:39 (refreshContinuation)
- scenario: Pick up subpath zero of a compound path with two open subpaths ending at the same point. Before finishing the extension, remove only the picked subpath with anchor editing. The remaining subpath shifts into index zero and passes the endpoint coordinate check. Finishing replaces it with the continued geometry plus the new anchors. Since the original subpath was removed, the pen should keep the newly drawn extension separate.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pen/penContinuation.ts, packages/path-tools/src/pen/usePenTool.ts
- size: design
- cause: subpath index and shared endpoint used as identity
- confidence: sure

## Files read

packages/path-tools/src/pen/penActions.ts
packages/path-tools/src/pen/penCommit.ts
packages/path-tools/src/pen/penContinuation.ts
packages/path-tools/src/pen/penHandle.ts
packages/path-tools/src/pen/penJoin.ts
packages/path-tools/src/pen/penOptions.ts
packages/path-tools/src/pen/penPreviewLayer.ts

<!-- done: 6 findings, files read: 7 -->
