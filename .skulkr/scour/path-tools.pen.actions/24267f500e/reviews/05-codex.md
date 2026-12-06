## An untouched quadratic path is rewritten when the pen finishes
- where: packages/path-tools/src/pen/penContinuation.ts:41 (commitContinuation)
- scenario: Click the endpoint of an imported open SVG path containing a Q segment and press Enter without drawing. The pen writes a cubic version and creates an undo entry. Finishing a pick-up with no edits should leave the node and history alone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no-op check compares serialized commands after quadratic degree elevation
- confidence: sure

## Finishing a continuation overwrites edits made after pick-up
- where: packages/path-tools/src/pen/penContinuation.ts:35 (commitContinuation)
- scenario: Pick up one subpath of a compound node and add an anchor. While the draft is active, update another subpath through the host's scene API. Enter writes a replacement built from the pick-up snapshot, reverting the other subpath's newer change.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penJoin.ts
- size: design
- cause: unchecked pick-up snapshot used as current node geometry
- confidence: sure

## The pen snaps its preview and its click to different targets
- where: packages/path-tools/src/pen/penActions.ts:51 (placementFor)
- scenario: Draw toward an off-grid open endpoint with grid snapping enabled. The rubber band follows the grid-snapped pointer, but clicking at the same position lands on the exact endpoint and joins. Near the first anchor the same mismatch can make the close hint disagree with the click.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penTrail.ts, packages/path-tools/src/pen/penTargets.ts
- size: function
- cause: pointer trail bypasses endpoint targeting
- confidence: sure

## A rejected continuation join still deletes the destination path
- where: packages/path-tools/src/pen/penJoin.ts:70 (commitJoin)
- scenario: Continue one node and click an endpoint on another node when the host's path-edit extension rejects the merged geometry. The built-in edit dep returns an empty array, but the pen still commits the other node's delete. A rejected join should preserve both nodes.
- evidence: read
- severity: high
- fix:
- size: function
- cause: delete queued without a replacement edit
- confidence: sure

## Removing the target during a join drag throws on release
- where: packages/path-tools/src/pen/penJoin.ts:41 (commitJoin)
- scenario: Start dragging a handle on an existing endpoint to join onto it. If a scene update removes that node before pointer-up, the release passes null to pathToAnchors and throws. The pen should abandon or re-resolve the join.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penActions.ts
- size: function
- cause: cached endpoint hit used without revalidation
- confidence: sure

## A double-click after an immediate join can remove an existing endpoint
- where: packages/path-tools/src/pen/penActions.ts:126 (createFinishOpenAction)
- scenario: With an 8 px radius, double-click the near end of a 6 px open segment while drawing a longer path. The first click joins, making that end interior. The second click can pick up the newly joined path by its remaining nearby end. The double-click handler then pops that existing endpoint and commits the shortened result. The joined path should keep all of its anchors.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penContinuation.ts
- size: function
- cause: double-click rollback assumes that the second click appended an anchor
- confidence: sure

## Closing a path can inherit Alt from an earlier handle drag
- where: packages/path-tools/src/pen/penHandle.ts:43 (pullHandle)
- scenario: Start a path with an Alt-drag, place at least two more anchors, then drag its first anchor to close with Alt released. The closing drag moves the outgoing handle but leaves the incoming handle absent or frozen. A fresh drag without Alt should pull both handles.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: gesture-local mirror break stored on the anchor across drags
- confidence: sure

## The preview hides the handles being pulled during a closing drag
- where: packages/path-tools/src/pen/penPreviewLayer.ts:141 (anchorMarks)
- scenario: Start a path with a click, add two more anchors, then drag from the first anchor to close. Its control handles move in scratch, but the preview shows no handle lines or dots there. If the last anchor has handles, the preview shows those instead.
- evidence: read
- severity: low
- fix:
- size: function
- cause: handle marks always target the last anchor
- confidence: sure

## The pen preview drops corner shapes from continued paths
- where: packages/path-tools/src/pen/penPreviewLayer.ts:79 (subpathToPath)
- scenario: Pick up an open polyline with a rounded interior corner. The preview overlays a sharp turn because its screen-space anchor conversion carries only points and handles. The continuation retains the rounded corner when it commits.
- evidence: read
- severity: low
- fix:
- size: function
- cause: corner metadata omitted from preview geometry
- confidence: sure

## A failed join batch still fires the insert success callback
- where: packages/path-tools/src/pen/penJoin.ts:85 (commitJoin)
- scenario: Use a custom insert builder with an inserted hook and a scene that refuses the join batch. commitOps returns false, but the pen calls the hook and discards the draft even though the replacement node was never inserted.
- evidence: read
- severity: low
- fix:
- size: function
- cause: commit result ignored
- confidence: sure

## Files read

packages/path-tools/src/pen/penActions.ts
packages/path-tools/src/pen/penCommit.ts
packages/path-tools/src/pen/penContinuation.ts
packages/path-tools/src/pen/penHandle.ts
packages/path-tools/src/pen/penJoin.ts
packages/path-tools/src/pen/penOptions.ts
packages/path-tools/src/pen/penPreviewLayer.ts

<!-- done: 10 findings, files read: 7 -->
