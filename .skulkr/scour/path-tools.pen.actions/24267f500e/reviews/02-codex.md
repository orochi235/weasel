## Double-clicking to join can remove the joined path's endpoint
- where: packages/path-tools/src/pen/penActions.ts:127 (createFinishOpenAction)
- scenario: At unit zoom, start a draft at (-100,0) and double-click (0,0) to join it to a short open path from (0,0) to (5,0). The first click commits the join, making (0,0) an interior anchor. The second click finds the joined path's endpoint at (5,0) within the 8 px reach and picks up that path without adding an anchor. The double-click action then removes (5,0) and writes the shortened path back. A double-click join should keep the joined path intact.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penActions.ts, packages/path-tools/src/pen/usePenTool.ts, packages/path-tools/src/pen/penScratch.ts
- size: design
- cause: unconditional pop without tracking what the second click did
- confidence: sure

## Picking up a quadratic path and immediately finishing rewrites it
- where: packages/path-tools/src/pen/penContinuation.ts:41 (commitContinuation)
- scenario: Click an endpoint of an imported open SVG path containing a Q command and press Enter without placing an anchor. The anchor round trip elevates Q to C, so the command comparison fails and writes an edit with an undo entry. An unchanged pickup should leave the path and undo history alone.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penContinuation.ts
- size: function
- cause: comparing normalized output with the original command encoding
- confidence: sure

## The handle being dragged to close a path has no preview marker
- where: packages/path-tools/src/pen/penPreviewLayer.ts:141 (anchorMarks)
- scenario: With three or more anchors, drag from the first anchor to close the path. The action sets draggingHandleAt to zero and updates that anchor's handles, but the preview draws handle lines and dots only for the last anchor. The active handle should be visible throughout the drag.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penPreviewLayer.ts
- size: function
- cause: handle marker index is hard-coded to the last anchor
- confidence: sure

## The preview hides an endpoint's incoming handle when it has no outgoing handle
- where: packages/path-tools/src/pen/penPreviewLayer.ts:141 (anchorMarks)
- scenario: Pick up the final endpoint of an open cubic path by clicking it. It has an incoming control but no outgoing control yet. The last-anchor preview omits its incoming handle line and dot even though the incoming control is present.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pen/penPreviewLayer.ts
- size: line
- cause: incoming handle rendering is nested under the outgoing handle check
- confidence: sure

## A rejected continuation join deletes the other path
- where: packages/path-tools/src/pen/penJoin.ts:70 (commitJoin)
- scenario: Continue path A and join onto path B while a path-edit extension rejects the new geometry. The editAnchors dep returns an empty op array as documented, but commitJoin still submits the delete for B. The failed join should leave both nodes intact.
- evidence: read
- severity: high
- fix: packages/path-tools/src/pen/penJoin.ts, packages/path-tools/src/pen/penActions.ts
- size: function
- cause: empty replacement ops do not abort the composite edit
- confidence: sure

## Removing a join target mid-drag crashes on release
- where: packages/path-tools/src/pen/penJoin.ts:41 (commitJoin)
- scenario: Start a handle drag on another path's endpoint to join onto it. Have a second canvas or the host delete that node before pointer-up. The drag still commits its captured hit, getEditablePath returns null and pathToAnchors throws. The pen should decline the stale join and leave a usable draft.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penJoin.ts, packages/path-tools/src/pen/penActions.ts
- size: function
- cause: captured endpoint is not revalidated at commit
- confidence: sure

## Finishing a continuation overwrites edits made since pickup
- where: packages/path-tools/src/pen/penContinuation.ts:35 (commitContinuation)
- scenario: Pick up a path in one canvas, move or reshape the node in another canvas sharing the scene, then add an anchor and press Enter in the first canvas. The edit is rebuilt against the pickup snapshot and replaces the current geometry, reverting the intervening edit. The commit should detect the change or preserve it.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penContinuation.ts, packages/path-tools/src/pen/penJoin.ts
- size: design
- cause: commit replaces the current path from a stale pickup snapshot
- confidence: sure

## Endpoint snapping can disagree with the preview close hint
- where: packages/path-tools/src/pen/penActions.ts:93 (createPlaceAnchorAction)
- scenario: At unit zoom with an 8 px close radius, draw a draft with its first anchor at (0,0). With an unrelated path endpoint at (12,0), hover and click at (6,0) with no other snapping. The preview marks the first anchor as hot, but placement moves the click to (12,0), outside the close zone, and joins onto the other path. The hint should predict the click's actual result.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penActions.ts, packages/path-tools/src/pen/penTrail.ts, packages/path-tools/src/pen/penTargets.ts
- size: design
- cause: the trail and action resolve different snap targets
- confidence: sure

## The closing curve is absent during a closing-handle drag
- where: packages/path-tools/src/pen/penPreviewLayer.ts:167 (penPreviewCommands)
- scenario: Draw an open three-anchor draft and drag the first anchor to close it. The drag adjusts the first anchor's incoming handle, but the preview still serializes the subpath as open and suppresses its rubber band during the drag. The segment controlled by that incoming handle appears only on release, so the user cannot see the closing curve they are shaping.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penActions.ts, packages/path-tools/src/pen/usePenTool.ts
- size: design
- cause: the preview receives no pending-close state
- confidence: sure

## The pen preview squares off existing rounded corners
- where: packages/path-tools/src/pen/penPreviewLayer.ts:79 (subpathToPath)
- scenario: Pick up an open polyline with a rounded interior corner. The decoded draft anchor retains its corner spec and commit serializes it, but the screen-space preview copies only the position and handles. The draft outline shows a sharp corner where the committed extension retains the round one.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pen/penPreviewLayer.ts
- size: function
- cause: screen-space anchor conversion drops the corner spec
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
