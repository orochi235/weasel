## Double-click finishing drops a distinct final anchor within the close radius
- where: packages/path-tools/src/pen/penActions.ts:154 (takeBackDoubleClick)
- scenario: At 1× with snapping off, click (0,0) and (50,0), then double-click (55,0). The second click's duplicate is removed, then the first click's distinct (55,0) anchor is removed too because it lies within the 8 px close radius. The finished path ends at (50,0) instead of retaining the short final segment.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: close hit radius used as anchor equality
- confidence: sure

## Continuation overwrites concurrent corner edits with unchanged coordinates
- where: packages/path-tools/src/pen/penContinuation.ts:36 (refreshContinuation)
- scenario: Pick up an open polyline with an interior corner and extend it. While the draft is active, change that corner's radius using the path corner editor. Corner metadata can change without changing commands or coordinates, so refresh leaves the old original and anchors in place. Finishing restores the old radius instead of preserving the independent edit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: path equality ignores corner metadata
- confidence: sure

## A drag join cuts off a target endpoint that moves before release
- where: packages/path-tools/src/pen/penJoin.ts:54 (commitJoin)
- scenario: Start dragging a handle from another path's endpoint, then move that target path before releasing. Release reads the moved target's anchors but keeps the joint from the press, discards the moved endpoint with tail.slice(1), and deletes the target node. The target's first segment is distorted. A join must use the current endpoint consistently or decline a stale hit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: press-time joint combined with release-time tail
- confidence: sure

## A refused insert discards the completed pen draft
- where: packages/path-tools/src/pen/penCommit.ts:37 (commitPen)
- scenario: Draw a valid path and press Enter while the host's insert dep declines it, returning null as permitted by InsertDep.commit. The pen clears its anchors and preview without creating a node, leaving nothing to retry once insertion is available. A refused join already retains its draft.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penActions.ts, packages/path-tools/src/pen/penJoin.ts
- size: function
- cause: insert refusal ignored
- confidence: sure

## Rebasing a continuation drops handles drawn on its closing anchor
- where: packages/path-tools/src/pen/penContinuation.ts:46 (refreshContinuation)
- scenario: Continue an open path of at least three anchors, then move one of its interior anchors through a concurrent scene edit while keeping the picked endpoint fixed. Close the draft by dragging from its first anchor. Rebase replaces that anchor with the existing path's first anchor, discarding the pen's closing handles while keeping the closed flag. The commit should retain the interior edit and the closure curve the pen just drew.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penActions.ts
- size: function
- cause: rebase carries edits only from the pickup endpoint onward
- confidence: sure

## Nonuniform zoom distorts rounded corners in the pen preview
- where: packages/path-tools/src/pen/penPreviewLayer.ts:83 (subpathToPath)
- scenario: Continue a path with a 10-unit rounded right-angle corner in a view scaled 4× horizontally and 1× vertically. The screen-space preview resolves the corner with a 20 px radius in both directions, while the world-space corner under the view has 40 px and 10 px setbacks. The outline should follow the displayed path as soon as the pen picks it up.
- evidence: read
- severity: low
- fix:
- size: line
- cause: corner specs scale by the geometric mean before expansion
- confidence: sure

## Hovering to close previews a different curve from clicking to close
- where: packages/path-tools/src/pen/penPreviewLayer.ts:169 (penPreviewCommands)
- scenario: Start a path by dragging out a mirrored handle, then place two more anchors and hover over the first until the close hint appears. The rubber band omits the first anchor's existing in-handle, so it can show a straight final segment even though clicking closes with a cubic through that handle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: close preview uses the ordinary new-anchor rubber band
- confidence: sure

## Files read

packages/path-tools/src/pen/penActions.ts
packages/path-tools/src/pen/penCommit.ts
packages/path-tools/src/pen/penContinuation.ts
packages/path-tools/src/pen/penHandle.ts
packages/path-tools/src/pen/penJoin.ts
packages/path-tools/src/pen/penOptions.ts
packages/path-tools/src/pen/penPreviewLayer.ts

<!-- done: 7 findings, files read: 7 -->
