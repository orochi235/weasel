## Continuing an untouched quadratic path creates an undo entry
- where: packages/path-tools/src/pen/penContinuation.ts:41 (commitContinuation)
- scenario: Click an endpoint of an imported open SVG path containing Q, then press Enter without drawing. The anchor round trip elevates Q to C, so samePath reports a change and the pen writes an edit. An untouched pickup should leave the path and undo history alone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no-op comparison after command normalization
- confidence: sure

## Finishing a continuation can undo a concurrent edit to the same path
- where: packages/path-tools/src/pen/penContinuation.ts:35 (commitContinuation)
- scenario: Pick up one open subpath of a compound node, then let a host update move an anchor in a different subpath while the pen draft is active. Pressing Enter with an extension rebuilds the entire node from the pickup snapshot and silently restores that other anchor's old position. The continuation should preserve the intervening edit or detect the conflict.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penJoin.ts
- size: design
- cause: whole-node edit based on a stale pickup snapshot
- confidence: sure

## A refused continuation edit can still delete the join target
- where: packages/path-tools/src/pen/penJoin.ts:70 (commitJoin)
- scenario: Continue path A and join it to B while A's host path representation refuses the proposed geometry. The scene edit dependency returns an empty editOps array when finishEdit refuses. The pen still submits a delete for B and resets the draft. A refused join should leave both nodes intact.
- evidence: read
- severity: high
- fix:
- size: function
- cause: deletion proceeds without an accepted replacement edit
- confidence: sure

## A join drag can throw if its target changes before release
- where: packages/path-tools/src/pen/penJoin.ts:41 (commitJoin)
- scenario: Start dragging a join handle on the endpoint of B, then delete B from the scene through a host update before releasing. The saved hit still reaches commitJoin, getEditablePath returns null, and pathToAnchors throws. The pen should revalidate the target before attempting the join.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penActions.ts
- size: function
- cause: cached endpoint hit used without validating live geometry
- confidence: sure

## A rejected join batch clears the draft and runs the insertion callback
- where: packages/path-tools/src/pen/penJoin.ts:82 (commitJoin)
- scenario: In a scene-backed host with no applyOps override, draw a path and join it to an existing endpoint using an insert builder. If the scene refuses the op batch, commitOps returns false but the pen still calls inserted and clears the draft. The callback should only run for a successful insertion and the draft should remain available after rejection.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penActions.ts
- size: function
- cause: commitOps result discarded
- confidence: sure

## A closing handle drag hides the handles being edited and the closing curve
- where: packages/path-tools/src/pen/penPreviewLayer.ts:167 (penPreviewCommands)
- scenario: Place three anchors and drag from the first to shape the close. The action edits anchor zero while leaving current.closed false until release. The preview draws an open outline, suppresses the rubber band, and shows handles only on the last anchor, so the changing closing curve and its controls are invisible until commit.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penActions.ts
- size: function
- cause: preview assumes the active anchor is last and the draft remains open during the drag
- confidence: sure

## Double-click cleanup can remove an existing node's real endpoint
- where: packages/path-tools/src/pen/penActions.ts:127 (createFinishOpenAction)
- scenario: Draw toward the open endpoint of B, with an endpoint of another open path C a few screen pixels farther away. Double-click B's end. The first click joins B and makes the joint interior to the resulting path. The second click can now pick up C from idle. The double-click action sees C's existing anchors, pops the picked-up endpoint, and commits the shortened C. The cleanup should only undo a draft anchor actually appended by the second click.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: double-click cleanup assumes every click appended an anchor
- confidence: sure

## The close hint can advertise a close where clicking joins another path
- where: packages/path-tools/src/pen/penActions.ts:91 (createPlaceAnchorAction)
- scenario: With ordinary point snapping disabled and the default 8 px close reach, hover 7 px from the draft's first anchor and 5 px from another path's end, with at least three draft anchors. The trail shows the close hint. The click hard-lands on the other endpoint, which is 12 px from the first anchor, then joins and removes the other node. The displayed close decision should match the click's placement decision.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penTrail.ts, packages/path-tools/src/pen/penTargets.ts
- size: design
- cause: hover checks a different landing point from the press
- confidence: sure

## A mixed compound path loses fill on its closed subpaths
- where: packages/path-tools/src/pen/penCommit.ts:33 (commitPen)
- scenario: Disable auto-commit on close, choose a fill, close a triangle, then draw a separate open two-anchor stroke and press Enter. The pen sends closed:false for the whole compound, so the default insert dep drops fill from the triangle too. The same loss occurs when the last subpath ends in a join. The closed regions should retain their chosen fill while the open stroke stays unfilled.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penJoin.ts, packages/editing/src/deps/insert.ts
- size: design
- cause: one closure flag controls fill for every subpath
- confidence: sure

## Double-clicking an already placed last anchor stores a duplicate
- where: packages/path-tools/src/pen/penActions.ts:127 (createFinishOpenAction)
- scenario: Place anchors at (0,0) and (100,0), wait past the double-click interval, then double-click the existing anchor at (100,0). Both clicks append at that position, and the finish action removes only the second append. The stored path has a redundant third anchor and a zero-length last segment. Open-finishing on the existing last anchor should keep the two anchors already drawn.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cleanup assumes the first click always contributes a new endpoint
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
