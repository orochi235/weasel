## A release-time move failure leaves the prior selection cleared
- where: packages/editing/src/actions/insert/action.ts:124 (onEnd)
- scenario: Start drawing with a node selected and a binding with an onMove behavior. Release at a point beyond the last move where that behavior throws. The release calls step before the selection-restoration finally block, so the insert aborts and the prior selection stays cleared. An unsuccessful insert should restore it.
- evidence: read
- severity: medium
- size: line
- cause: release frame outside rollback scope
- confidence: sure

## Later insert behaviors read stale endpoints from the gesture context
- where: packages/editing/src/actions/insert/frame.ts:41 (shapeEndpoints)
- scenario: Bind two move behaviors. The first offsets an unsnapped end by 10 units. The second reads the end from GestureContext.current for its own adjustment. Its preview argument contains the adjusted point, but its context still contains the snap result from before the first behavior. A composed behavior should see the same end through both inputs.
- evidence: read
- severity: medium
- size: line
- cause: context updated only after the behavior loop
- confidence: sure

## Alt changes at a stationary release are ignored
- where: packages/editing/src/actions/insert/action.ts:124 (onEnd)
- scenario: Drag a rectangle from (0,0) to (40,20), then press Alt and release the pointer without moving it. The dispatcher passes Alt on the release, but the insert commits the corner box (0,0,40,20) instead of the centered box (-40,-20,80,40). This also leaves release-time snap modifier changes unapplied.
- evidence: read
- severity: medium
- size: function
- cause: release frame gated solely on pointer position
- confidence: sure

## Insert preview copies freeze while their container animates
- where: packages/editing/src/actions/insert/action.ts:70 (copiesNow)
- scenario: Draw inside a container that computes copy offsets from its painted pose, as in the pose-dependent copies exercised by useContentBounds.test.ts. If that pose animates during the drag, the preview copies stay at their first offsets as long as the container id is unchanged. Existing children and the committed node draw at the current offsets.
- evidence: read
- severity: medium
- size: function
- cause: copy transforms cached by container id alone
- confidence: sure

## Click placement can mint a radial shape smaller than its minimum
- where: packages/editing/src/actions/insert/placeAction.ts:86 (place action run)
- scenario: Bind a click to place a four-sided polygon with size 40 by 20 and minimum size 40 by 20. The action floors the requested box and insertShape floors the initial radius, but fitRadialExtras overwrites the radius with 10. The polygon at the default rotation consequently spans only 20 units horizontally while carrying a 40-unit minimum width.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/extras.ts
- size: function
- cause: click fitting overwrites the radial minimum
- confidence: sure

## A rejected move still exposes its invalid endpoint to release behaviors
- where: packages/editing/src/actions/insert/frame.ts:48 (shapeEndpoints)
- scenario: Use the conditional NaN-returning behavior exercised by insert.reposition.test.ts and release while it still returns NaN. finiteFrame keeps the last valid preview, but shapeEndpoints has already written NaN into GestureContext.current. A binding whose onEnd uses that endpoint to construct an op reads the rejected geometry instead of the last valid drag state.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/action.ts
- size: function
- cause: gesture context mutated before frame validation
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

<!-- done: 6 findings, files read: 14 -->
