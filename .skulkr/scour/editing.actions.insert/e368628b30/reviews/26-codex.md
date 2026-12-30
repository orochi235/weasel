## A throwing params thunk leaves the insert start open
- where: packages/editing/src/actions/insert/session.ts:203 (beginInsert)
- scenario: Supply an insert binding with a params thunk that reads the active document and throws when it is unavailable. The start snap opens and behaviors receive onStart before frameInputs resolves the thunk. The throw escapes the start cleanup scope, so there is no ongoing handle to close the snap or cancel and settle behaviors, and the previous selection stays cleared.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: initial frame built outside the start cleanup scope
- confidence: sure

## The landing preview uses the destination layer's coordinates as drawing coordinates
- where: packages/editing/src/actions/insert/lands.ts:35 (insertLanding)
- scenario: Enable a stored grid and draw on one parallax layer, then carry the shape onto a page on a different plane with the camera panned. The default peek converts the shape to the destination layer's world before storing it. The preview compares that layer's AABB directly to the drawing plane's AABB and supplies it as lands. The overlay then maps it out of the drawing plane, so the landing preview and the bounds given to behaviors are displaced or scaled relative to the committed node.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/session.ts
- size: function
- cause: missing destination-to-drawing plane conversion
- confidence: sure

## Adjusting an insert from the last-operation panel restores the old selection
- where: packages/editing/src/actions/insert/action.ts:162 (replay)
- scenario: Select a node, draw a polygon, then change Sides in the last-operation panel. The keeper undoes the original entry and restores the selection from before the draw. The insert replay jumps straight to commitInsert, where clearedSelection sees that selection and omits the clear from the replacement entry. The old node becomes selected again even though the replacement polygon was inserted successfully.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/commit.ts
- size: function
- cause: replay skips the original selection clear
- confidence: sure

## Releasing Space can resize the carried shape on a stationary pointer
- where: packages/editing/src/actions/insert/frame.ts:56 (resizeFrame)
- scenario: Use the port snap from insert.carryFrame.test.ts at x=43. Draw a horizontal line from x=0 with the pointer at x=44 so its end snaps to x=43. Hold Space and move two units right, carrying the endpoints to x=2 and x=45. Release Space, then release the pointer at the same spot. The release recalculates a resize frame and snaps the carried end back from x=45 to x=43. The line should keep the carried extent when the pointer remains still.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/repositionAction.ts, packages/editing/src/actions/insert/action.ts
- size: function
- cause: resume resnaps a carried end before any resize motion
- confidence: sure

## A behavior's carry offset does not move an explicit radial center
- where: packages/editing/src/actions/insert/frame.ts:121 (carryFrame)
- scenario: Draw a polygon with explicit center (100,100) and radius 20, as in insert.carryFrame.test.ts. Add a behavior that shifts the start five units down on carry, as in the same suite. Carry ten units right with Space. The shaped endpoints both include the behavior's five-unit shift, while carried includes only (10,0), so extras.center is (110,100) instead of (110,105). The visible polygon misses the behavior's whole-shape translation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: explicit center tracks snapped origin rather than the shaped start
- confidence: sure

## A later behavior can override a snap target acquired after the start changes
- where: packages/editing/src/actions/insert/frame.ts:71 (resizeFrame)
- scenario: With Shift down on a line, put the pointer where the initial angle ray misses a finite guide. Let one insert behavior adjust the start so the new ray intersects that guide within snap range. The end resnaps and the next behavior sees the guide point, but can move the end away because endHeld still records the first snap's miss. A target holding the recomputed end should have priority over that behavior answer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resnapping updates the end point without its held state
- confidence: sure

## A failed resize frame leaves snap marks from the rejected point
- where: packages/editing/src/actions/insert/frame.ts:202 (restoreFrame)
- scenario: Draw a rectangle with an insert behavior that looks up a target during onMove and throws when the target has just been deleted. Move from an unsnapped point onto a guide on that failing frame. resizeFrame has already snapped the end and published the guide mark before the behavior runs. restoreFrame puts the endpoints back but does nothing to the end snap on a resize, so the guide still marks the rejected point while the outline is at the last accepted point.
- evidence: read
- severity: low
- fix: packages/core/src/domains/snap/spanSnap.ts
- size: design
- cause: frame rollback omits end snap state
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

<!-- done: 7 findings, files read: 14 -->
