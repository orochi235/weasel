## Double-click finishing drops a distinct nearby endpoint
- where: packages/path-tools/src/pen/penActions.ts:149 (takeBackDoubleClick)
- scenario: At 1× zoom with snapping off, click (0,0), click (100,0), then double-click (105,0). After dropping the second click, the action also drops (105,0) because it is within the default 8 px close radius of (100,0). The finished path should retain the distinct endpoint placed by the first click.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Close hit radius doubles as the duplicate-anchor test.
- confidence: sure

## Rebasing a continuation can undo a close the user just drew
- where: packages/path-tools/src/pen/penContinuation.ts:52 (refreshContinuation)
- scenario: Pick up an open path, draw several new anchors, then externally move the picked endpoint before closing the draft. The continuation detaches as intended, but the detached subpath is forced open, so the explicit close disappears. The detached drawing has enough anchors to preserve a closed contour.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Detachment clears the closed flag unconditionally.
- confidence: sure

## Continuing a path can overwrite concurrent corner edits
- where: packages/path-tools/src/pen/penContinuation.ts:36 (refreshContinuation)
- scenario: Pick up one end of a polyline, change the radius of an interior corner through the anchor editor, then add an anchor and finish. The corner edit leaves commands and coordinates unchanged, so the continuation writes back from the old path and restores its former corner geometry. The extension and corner edit should both survive.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: The stale-path check compares commands and coordinates only.
- confidence: sure

## Drag-joining after a target endpoint moves distorts the target segment
- where: packages/path-tools/src/pen/penJoin.ts:55 (commitJoin)
- scenario: Start a handle drag on another path's first endpoint at (100,0), move that endpoint to (100,40) through a concurrent scene edit, and release. The join keeps the press-time joint at (100,0), drops the moved endpoint from the refreshed target, and deletes the target node. The join should preserve the moved endpoint or decline and leave the target intact.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Release validates the subpath but only uses press-time coordinates for the joint.
- confidence: sure

## Rebasing a close drag drops the handles the user pulled
- where: packages/path-tools/src/pen/penContinuation.ts:46 (refreshContinuation)
- scenario: Pick up a multi-anchor open path, extend it, and drag on its far end to close it. Move an interior anchor through a concurrent edit while the close drag is active, leaving the picked endpoint in place. The rebase keeps the interior move but copies the far end from the scene, discarding the close drag's handles and changing the curve shown in the preview.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penActions.ts
- size: function
- cause: The rebase carries draft edits at the picked endpoint only.
- confidence: sure

## Panning during a continuation shifts the committed extension away from the placement
- where: packages/path-tools/src/pen/penContinuation.ts:72 (commitContinuation)
- scenario: Pick up an endpoint on a parallax layer, pan the camera, then place and finish an anchor. The new anchor is recorded in the current view's world plane but converted back into the layer using the pickup camera's map. It renders away from the point where it was placed, and the old draft segment no longer overlays its source after the pan.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penActions.ts, packages/path-tools/src/pen/penTrail.ts, packages/path-tools/src/pen/penPreviewLayer.ts, packages/path-tools/src/pen/penJoin.ts
- size: design
- cause: Scene geometry and new pointer points share a draft coordinate space tied to two different camera states.
- confidence: sure

## Continued rounded corners change shape in the preview under nonuniform zoom
- where: packages/path-tools/src/pen/penPreviewLayer.ts:83 (subpathToPath)
- scenario: Pick up a path with a rounded interior corner at view scale (4,1). The preview transforms the anchor coordinates and scales the corner radius by the geometric mean, then draws a newly rounded corner in screen space. The source corner is stretched along X, so the preview diverges from the source and from the unchanged corner in the eventual commit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: The screen transform keeps editable corner radii instead of expanding the corner curves.
- confidence: sure

## The closing preview ignores the first anchor's incoming handle
- where: packages/path-tools/src/pen/penPreviewLayer.ts:170 (penPreviewCommands)
- scenario: Drag the first anchor to create mirrored handles, add two corner anchors, and hover over the first anchor. The band shows a straight segment into the close target because the last anchor has no out-handle. Clicking closes with a cubic through the first anchor's in-handle, so the closing segment jumps to a different shape.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: The close-hint path uses the same one-handle rubber band as an ordinary placement.
- confidence: sure

## Files read

packages/path-tools/src/pen/penActions.ts
packages/path-tools/src/pen/penCommit.ts
packages/path-tools/src/pen/penContinuation.ts
packages/path-tools/src/pen/penHandle.ts
packages/path-tools/src/pen/penJoin.ts
packages/path-tools/src/pen/penOptions.ts
packages/path-tools/src/pen/penPreviewLayer.ts

<!-- done: 8 findings, files read: 7 -->
