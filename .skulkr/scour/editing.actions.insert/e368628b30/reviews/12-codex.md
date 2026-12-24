## A stationary release commits with the previous move's modifiers
- where: packages/editing/src/actions/insert/action.ts:124 (insertAction onEnd)
- scenario: Drag a rectangle from (10, 10) to (50, 30), press Alt, then release the mouse at (50, 30). The release carries Alt but skips frame shaping because the coordinates match, so the rectangle still uses the corner origin. A release at the same point should apply Alt just as a release that moved a pixel does.
- evidence: read
- severity: medium
- size: function
- cause: release refresh checks coordinates alone
- confidence: sure

## A release-frame exception leaves the prior selection cleared
- where: packages/editing/src/actions/insert/action.ts:124 (insertAction onEnd)
- scenario: Start drawing with a node selected and an insert behavior that throws from onMove when its guide disappears. If the first affected sample arrives on pointerup past the last move, step throws before the selection recovery block. The insert ends without a node and the old selection is lost. A failure before committing should restore the selection just like a commit-stage failure.
- evidence: read
- severity: medium
- size: line
- cause: final frame outside selection recovery
- confidence: sure

## Insert preview copies stay at their first transforms as a container animates
- where: packages/editing/src/actions/insert/action.ts:70 (copiesNow)
- scenario: Draw inside a container whose copiesFromPose produces a mirror from its animated painted pose. While the drag remains inside the container, its mirror moves but the insertion preview keeps using the transforms captured on its first overlay read. The preview should follow the same painted transforms as the container's existing children.
- evidence: read
- severity: medium
- size: function
- cause: copy cache keyed only by parent ID
- confidence: sure

## A target change during a drag can leave the preview in the previous container's frame
- where: packages/editing/src/actions/insert/session.ts:145 (pressStart)
- scenario: Start inside an explicit insertInto group, then have the host redirect insertion to another group before release without holding Space. The built-in dep resolves the destination on each peek and commit using the current registry. The action still supplies the original parent to insertLanding and copiesNow, so a preview can show the original group's copies and measure a newly local pose under the wrong group.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/action.ts, packages/editing/src/actions/insert/frame.ts, packages/editing/src/actions/insert/session.ts
- size: design
- cause: destination captured separately from the dep's live destination
- confidence: sure

## The next insert behavior reads a stale current point
- where: packages/editing/src/actions/insert/frame.ts:44 (shapeEndpoints)
- scenario: Bind two behaviors, one that aligns the end to a guide and one that reads GestureContext.current to decide whether the end has crossed a boundary. The second receives the aligned point as proposed.current and the pre-alignment point in its context, so it can make the opposite decision from the geometry it was handed.
- evidence: read
- severity: medium
- size: line
- cause: current map updated only before and after the chain
- confidence: sure

## The first behavior move can see a provisional snap from the previous anchor
- where: packages/editing/src/actions/insert/frame.ts:26 (shapeEndpoints)
- scenario: Bind a line behavior that moves the start in onMove and lets Shift constrain the end. Once the snap has been reanchored, release Shift and reverse the drag so the behavior stops overriding the start. On the next Shift-held move the first proposal can be snapped around the previous shaped start before the behavior sees it. A behavior that decides whether to override the end based on that proposal can keep the stale answer because an explicit end override skips reanchoring.
- evidence: read
- severity: low
- size: function
- cause: snap anchor persists across frames with changing behavior output
- confidence: likely

## A centered line shows its anchor dot at the moving endpoint
- where: packages/editing/src/actions/insert/action.ts:112 (insertAction overlay)
- scenario: Hold Alt and drag a line from (50, 50) to (90, 70). The line extends symmetrically from (10, 30) to (90, 70), but the anchor dot follows (10, 30). The anchor dot should mark the fixed press at (50, 50), which is already recorded in ends.start.
- evidence: read
- severity: low
- size: line
- cause: overlay uses the mirrored geometry endpoint as its anchor
- confidence: sure

## Custom click-to-place kinds receive style fields twice
- where: packages/editing/src/actions/insert/placeAction.ts:77 (placeAction run)
- scenario: Place a custom rectangle kind with a fill using a custom insert node factory. The factory receives both extras.style.fill and extras.fill because its binding fields pass through buildExtras. The click-to-place contract recorded in the editing changelog says style params reach the dep only under extras.style.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/insert/shape.ts, packages/editing/src/actions/insert/extras.ts
- size: function
- cause: custom extras copy raw params before adding the normalized style
- confidence: sure

## A polygon can be created smaller than the minimum stored on it
- where: packages/editing/src/actions/insert/shape.ts:108 (insertShape)
- scenario: Bind a corner-drawn polygon with minSize of 80 by 20 and drag less than that minimum. The drag box grows to 80 by 20, but the default polygon radius is at most 10 because it inscribes in the short side. The dep stores the polygon's actual vertex bounds and minSize together, leaving a polygon at most 20 units wide with a minimum width of 80. A click-to-place polygon has the same issue because it uses the short side to fit its radius.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/extras.ts, packages/editing/src/actions/insert/placeAction.ts
- size: design
- cause: minimum applied to the construction box instead of the committed extent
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

<!-- done: 9 findings, files read: 14 -->
