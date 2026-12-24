## From-center line preview marks the moving endpoint as the anchor
- where: packages/editing/src/actions/insert/action.ts:112 (insertAction overlay)
- scenario: Hold Alt and drag a line from (100, 100) to (130, 100). The endpoints are (70, 100) and (130, 100), and the anchor dot follows (70, 100) as the pointer moves. The anchor should stay at the growth center (100, 100), which is already represented by ends.start.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/insert/action.ts
- size: line
- cause: preview uses the mirrored endpoint as the gesture anchor
- confidence: sure

## A release at the last pointer position ignores modifier changes
- where: packages/editing/src/actions/insert/action.ts:124 (insertAction onEnd)
- scenario: Drag a rectangle with Alt held, stop moving the pointer, release Alt, then release the mouse at that position. The release context has Alt up, but the insert still commits the from-center box because the frame update checks only world coordinates. Shift and snap suspension can likewise remain latched to the last move.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/action.ts
- size: function
- cause: release frame invalidation ignores modifiers and roles
- confidence: sure

## A failed release frame leaves the prior selection cleared
- where: packages/editing/src/actions/insert/action.ts:124 (insertAction onEnd)
- scenario: With a node selected, start an insert that has a consumer behavior whose onMove throws on the release frame, then release past the last move. No node is inserted, and the dispatcher logs the error, but the old selection stays cleared because step ran outside the selection-restoring finally.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/action.ts
- size: line
- cause: final frame update sits outside the rollback scope
- confidence: sure

## Insert preview copies go stale when a container moves during the draw
- where: packages/editing/src/actions/insert/action.ts:70 (insertAction copiesNow)
- scenario: Begin drawing inside a container whose copiesFromPose uses an animated pose. After the first overlay read, the container's painted pose changes while its id stays the same. The scene paints the children with updated copy transforms while the insert preview continues using the first ones.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/action.ts
- size: function
- cause: copy cache keyed only by the parent id
- confidence: sure

## Repositioning can resize a shape whose endpoint was snapped
- where: packages/editing/src/actions/insert/frame.ts:94 (nextFrame)
- scenario: Draw a rectangle with its moving endpoint held by an object snap target, then hold Space and move far enough along the same direction to leave that target's reach. carryStart translates the start, but shapeEndpoints replaces the old snapped endpoint with an independently snapped or raw pointer. The rectangle changes size during a gesture advertised as moving the whole shape.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/frame.ts, packages/editing/src/actions/insert/action.ts
- size: function
- cause: reposition carries one endpoint and recomputes the other independently
- confidence: sure

## A radial drag can commit a shape smaller than its minimum size
- where: packages/editing/src/actions/insert/shape.ts:108 (insertShape)
- scenario: Bind a four-sided polygon with a minimum size of 100 by 20 and drag in corner mode to make a 100 by 20 box. The fallback circumradius is 10, so the resulting polygon is at most 20 units wide even though its stored minimum width is 100.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/shape.ts, packages/editing/src/actions/insert/extras.ts
- size: function
- cause: minimum is applied to the drag box instead of the radial geometry
- confidence: sure

## Later insert behaviors see a stale current point in the gesture context
- where: packages/editing/src/actions/insert/frame.ts:41 (shapeEndpoints)
- scenario: With no snap target holding the endpoint, the first insert behavior returns a replacement current point. The next behavior receives that point in its proposal, but reading the gesture key from ctx.current yields the original point. A behavior using ctx.current to decide whether to claim or adjust the proposal can therefore act on a different position from the one it was handed.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/insert/frame.ts
- size: line
- cause: current map updated outside the behavior loop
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
