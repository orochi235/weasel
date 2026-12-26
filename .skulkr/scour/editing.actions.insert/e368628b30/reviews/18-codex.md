## Shifting the start can discard a held end snap
- where: packages/editing/src/actions/insert/frame.ts:66 (shapeEndpoints)
- scenario: Draw a Shift-constrained line whose end snaps to a target. A move behavior returns only a new start. The first end result reports held, yet the final resnap runs about the shifted start and can replace the held target with a different point. The endpoint the behavior saw and the held target should stay fixed.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: final resnap ignores held status
- confidence: sure

## Space can resize a drag when a behavior places the end
- where: packages/editing/src/actions/insert/frame.ts:69 (shapeEndpoints)
- scenario: A rectangle starts at (0, 0). A guide behavior aligns its end to x=80 when close, so a pointer at (78, 40) previews an 80-wide box. Holding Space and moving 20 units right feeds the behavior the translated original proposal at x=98. If it is now outside the guide range, the new box ends at x=98 and is 78 wide. Repositioning should translate the accepted 80-wide box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: carry preserves pre-behavior reach and reruns endpoint shaping
- confidence: sure

## A failure while anchoring the shaped start leaves started behaviors open
- where: packages/editing/src/actions/insert/session.ts:182 (pressStart)
- scenario: A behavior starts a guide or timer and offsets the press point. The original point snap is unheld, so anchor replaces it and ends its session. If that snap provider throws from end, pressStart throws without an ongoing handle and never cancels or settles the already-started behavior.
- evidence: read
- severity: low
- fix:
- size: function
- cause: startup cleanup covers snap only after behavior initialization
- confidence: sure

## A failed final move can still commit the preceding frame
- where: packages/editing/src/actions/insert/action.ts:71 (step)
- scenario: An insert behavior throws while handling the last move, after an earlier move produced a valid preview. The dispatcher logs the throw and keeps the drag alive. Releasing at the failed move's coordinates skips release shaping because tried already points there, so the earlier geometry commits. The same exception raised during release shaping aborts and cancels the behaviors.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: attempted release position recorded before throwing frame calculation
- confidence: sure

## The preview omits the page-edge correction the insert dep commits
- where: packages/editing/src/actions/insert/lands.ts:24 (insertLanding)
- scenario: With the pasteboard off and a page ending at x=100, drag a rectangle from (102, 20) to (107, 40) in the gutter. The dep moves it to x=99 to overlap the page, as exercised by insert.pages.test.tsx. The preview remains at x=102. With no stored quantizer, the landing helper exits before reading the corrected pose. With a quantizer, it only adds the quantizer's change to the drag box, so the page shift is still missing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: landing uses a quantization delta and discards placement
- confidence: sure

## Insert can use the wrong coordinate plane when a page chooses its layer
- where: packages/editing/src/actions/insert/action.ts:150 (insertAction)
- scenario: In a paged canvas with no explicit insertInto target, the top-level insert layer and the page under the press have different parallax transforms. Both actions give inPlane the dep's point-free layer lookup, which chooses the top-level layer. The commit resolves the page from ends.site and uses the page's layer, interpreting the geometry in a different plane from the one the action used.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/placeAction.ts, packages/core/src/interactions/actions/planeInput.ts, packages/core/src/interactions/actions/insertDeps.ts, packages/editing/src/deps/insert.ts
- size: design
- cause: coordinate plane chosen before site-dependent layer resolution
- confidence: likely

## The 2D extent veto blocks valid 3D footprints
- where: packages/editing/src/actions/insert/commit.ts:53 (commitInsert)
- scenario: Use the kernel3d insert dep and drag the rectangle tool horizontally across the ground in a perspective view. The screen-space box has zero height, so commitInsert returns before the dep can cast the two ends. Kernel3d sizes the footprint from the ground hits and supplies a minimum depth even when the hits share a ground axis.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/insertDeps.ts, packages/kernel3d/src/insert.ts
- size: design
- cause: screen-space area check precedes host footprint validation
- confidence: sure

## Insert behaviors measure the unsnapped extent when the stored grid changes the preview
- where: packages/editing/src/actions/insert/frame.ts:55 (shapeEndpoints)
- scenario: In the stored-size quantization setup from insert.quantizeFrame.test.tsx, add an onMove behavior that puts a guide at the proposed box's right edge. Draw a rectangle 25 units wide on the 4-unit grid. The behavior sees width 25 while the preview and commit use width 24. The behavior's proposed bounds should describe the extent it is positioning its guide against.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/action.ts, packages/editing/src/actions/insert/lands.ts
- size: function
- cause: frame bounds bypass the landing calculation
- confidence: sure

## Files read

packages/editing/src/actions/insert/action.ts
packages/editing/src/actions/insert/commit.ts
packages/editing/src/actions/insert/extras.ts
packages/editing/src/actions/insert/frame.ts
packages/editing/src/actions/insert/geometry.ts
packages/editing/src/actions/insert/lands.ts
packages/editing/src/actions/insert/live.ts
packages/editing/src/actions/insert/params.ts
packages/editing/src/actions/insert/placeAction.ts
packages/editing/src/actions/insert/repositionAction.ts
packages/editing/src/actions/insert/rotateAction.ts
packages/editing/src/actions/insert/session.ts
packages/editing/src/actions/insert/shape.ts
packages/editing/src/actions/insert/style.ts

<!-- done: 8 findings, files read: 14 -->
