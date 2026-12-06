## A double-click can delete an existing endpoint after closing a draft
- where: packages/path-tools/src/pen/penActions.ts:126 (createFinishOpenAction)
- scenario: Start a draft near an open path's endpoint while outside its pickup radius. Add two anchors, then double-click a point within the close radius of both the draft's start and the existing endpoint. The first click closes and commits the draft. The second click picks up the existing path. The double-click handler pops that path's endpoint and writes the shortened path back. Only the work done by the second click should be undone.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penScratch.ts, packages/path-tools/src/pen/usePenTool.ts
- size: design
- cause: double-click assumes the second click appended an anchor
- confidence: sure

## A modifier-click with one anchor fails to place the second anchor
- where: packages/path-tools/src/pen/penActions.ts:117 (createFinishOpenAction)
- scenario: Place one anchor, then Cmd-click on macOS or Ctrl-click elsewhere. The finish action declines, but the placement binding forbids the platform modifier, so the documented fallback does not place an anchor.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pen/usePenTool.ts
- size: line
- cause: fallback binding excludes the triggering modifier
- confidence: sure

## Finishing an untouched quadratic path writes an edit
- where: packages/path-tools/src/pen/penContinuation.ts:41 (commitContinuation)
- scenario: Pick up an open SVG path such as M 0 0 Q 30 40 60 0 and immediately press Enter. The anchor round trip degree-elevates Q to C, so samePath rejects the equivalent result and creates an undo entry even though nothing was drawn.
- evidence: read
- severity: low
- size: function
- cause: change detection compares a re-encoded path with the original commands
- confidence: sure

## Finishing a continuation overwrites edits made while the draft was open
- where: packages/path-tools/src/pen/penContinuation.ts:35 (commitContinuation)
- scenario: Pick up the open subpath of a compound node, add an anchor, then let a scene update change a different subpath before pressing Enter. The commit rebuilds every subpath from the pickup snapshot and discards the newer edit. The join path also uses this snapshot when replacing the continued node's geometry.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penJoin.ts
- size: design
- cause: commit bases the entire replacement on stale geometry
- confidence: sure

## Joining can delete the target when the continued path rejects the edit
- where: packages/path-tools/src/pen/penJoin.ts:70 (commitJoin)
- scenario: Continue a path whose path-edit extension rejects the proposed join. The default editAnchors dep returns an empty op list for the rejected edit. The pen still appends a delete op for the other node and commits it, losing the target even though no joined geometry was stored.
- evidence: read
- severity: medium
- size: function
- cause: target deletion proceeds after the edit produces no ops
- confidence: sure

## Removing the target during a handle drag makes the join throw on release
- where: packages/path-tools/src/pen/penJoin.ts:41 (commitJoin)
- scenario: Drag from another path's endpoint to join it. Delete that node from the scene before pointer-up, for example through a host update. The drag captured a valid hit on start, but commit decodes the now-null editable path. A stale hit should decline the join without throwing.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penActions.ts
- size: function
- cause: join does not revalidate its captured endpoint
- confidence: sure

## A refused join clears the draft and runs the insertion callback
- where: packages/path-tools/src/pen/penJoin.ts:82 (commitJoin)
- scenario: Use the scene commit fallback and attempt a join whose batch the scene refuses. commitOps returns false, but commitJoin still fires the new node's inserted callback and clears the draft. The host hears about an insertion that did not occur and the user's pending path is lost.
- evidence: read
- severity: medium
- size: function
- cause: commit result is ignored
- confidence: sure

## The hover close hint can disagree with the next click
- where: packages/path-tools/src/pen/penActions.ts:91 (createPlaceAnchorAction)
- scenario: With grid snapping enabled, use a draft with at least three anchors and an off-grid open endpoint nearby. For example, place the first anchor at (0,0), put another path's endpoint at (14,0), and hover at (7,0) with a 30-unit grid and an 8-pixel reach at 1x. The trail snaps to (0,0) and displays the close hint. Clicking the same position takes the endpoint at (14,0) and joins instead. The drag start uses the same placement order as the click.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penTrail.ts, packages/path-tools/src/pen/penTargets.ts
- size: function
- cause: hover and press use different target resolution
- confidence: sure

## Dragging to close hides the handle being edited and the closing curve
- where: packages/path-tools/src/pen/penPreviewLayer.ts:168 (penPreviewCommands)
- scenario: Draw three corner anchors and drag from the first to close with a curve. The drag edits anchor zero, but the preview draws handles only for the last anchor and keeps the outline open. The user cannot see the closing segment or the controls shaping it until release.
- evidence: read
- severity: medium
- size: function
- cause: preview ignores the closing drag's active anchor and segment
- confidence: sure

## Double-clicking the start of a two-anchor draft commits a degenerate closed path
- where: packages/path-tools/src/pen/penActions.ts:93 (createPlaceAnchorAction)
- scenario: Draw A then B, then double-click A. The first click appends A again since only two anchors exist. The second sees three anchors and closes A–B–A before the double-click handler can take back the second click. Double-click finishing should keep the first click's placement and finish open in this case.
- evidence: read
- severity: medium
- size: design
- cause: second click closes and commits before double-click arbitration
- confidence: sure

## Starting a handle drag clears its first snap readout
- where: packages/path-tools/src/pen/penActions.ts:178 (createDragHandleAction)
- scenario: While drawing a path with grid snapping enabled and the rubber-band snap session active, start a handle drag and pause after crossing the drag threshold. The first handle update snaps and publishes its marks, then trail.update ends the rubber-band session and clears the shared snap readout. The snapped handle has no marks until another move.
- evidence: read
- severity: low
- size: line
- cause: old snap session teardown runs after the new session publishes
- confidence: sure

## Files read
packages/path-tools/src/pen/penActions.ts
packages/path-tools/src/pen/penCommit.ts
packages/path-tools/src/pen/penContinuation.ts
packages/path-tools/src/pen/penHandle.ts
packages/path-tools/src/pen/penJoin.ts
packages/path-tools/src/pen/penOptions.ts
packages/path-tools/src/pen/penPreviewLayer.ts
<!-- done: 11 findings, files read: 7 -->
