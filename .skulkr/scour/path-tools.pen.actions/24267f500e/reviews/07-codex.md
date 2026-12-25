## Rebasing a continuation can discard a completed close
- where: packages/path-tools/src/pen/penContinuation.ts:49 (refreshContinuation)
- scenario: Pick up an open subpath, add several anchors, then delete the original node through a concurrent edit before clicking the draft's first anchor to close. The draft is moved into finishedSubpaths as closed, but rebasing keeps only the extension and marks it open. commitPen then passes that open subpath as finished into insertion even though the click requested a closed region and its fill.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: close applied before validating the continuation's original endpoint
- confidence: sure

## Double-click finish can remove the intended endpoint of a short final segment
- where: packages/path-tools/src/pen/penActions.ts:149 (takeBackDoubleClick)
- scenario: At 100% zoom with default reach, click at (0,0), then (40,0), then double-click at (46,0) after the click at (40,0) is outside the double-click time window. With snapping inactive, the second double-click anchor is removed, then the intended (46,0) anchor is also removed because it lies within eight pixels of (40,0). The committed path ends at (40,0) instead of keeping the six-pixel final segment.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: close-hit radius used as a duplicate-anchor test
- confidence: sure

## Drag-joining to an endpoint that moves bends or shifts the target's first segment
- where: packages/path-tools/src/pen/penJoin.ts:51 (commitJoin)
- scenario: Begin a drag-join onto an open path's first anchor, move the target path through another scene edit while the drag is active, then release. The original press supplies the joint position, while the new target path supplies the outgoing handle and subsequent anchors. The updated endpoint is discarded and the target node is deleted, producing a splice that preserves neither the original nor the moved target segment. Revalidate the endpoint before consuming the target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release validates the subpath but not the endpoint position
- confidence: sure

## The close hint previews a straight edge that commits as a curve
- where: packages/path-tools/src/pen/penPreviewLayer.ts:106 (rubberBand)
- scenario: Drag out mirrored handles on the first anchor, click two corner anchors, then hover over the first anchor until the close ring appears. The rubber band draws a straight edge because the final anchor has no outgoing handle. Clicking commits a cubic closing segment through the first anchor's incoming handle. While the close hint is active, the preview should show that cubic.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rubber band ignores the closing anchor's incoming handle
- confidence: sure

## Continuing a path can overwrite concurrent corner changes
- where: packages/path-tools/src/pen/penContinuation.ts:36 (refreshContinuation)
- scenario: Pick up the end of an open polyline, then use a second editor on the same document to change an interior anchor's corner radius without moving any anchors. Extend the path and finish. The commands and world coordinates still match, so refreshContinuation retains the stale original. The tracked rewrite takes the original corner data and replaces the concurrent radius change.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: geometry-only comparison used to detect path edits
- confidence: sure

## Files read

packages/path-tools/src/pen/penActions.ts
packages/path-tools/src/pen/penCommit.ts
packages/path-tools/src/pen/penContinuation.ts
packages/path-tools/src/pen/penHandle.ts
packages/path-tools/src/pen/penJoin.ts
packages/path-tools/src/pen/penOptions.ts
packages/path-tools/src/pen/penPreviewLayer.ts

<!-- done: 5 findings, files read: 7 -->
