## Space carry can resize a shape whose end was held by a snap target
- where: packages/editing/src/actions/insert/frame.ts:37 (shapeEndpoints)
- scenario: Bind an insert behavior that rounds the moving end to a 10-unit grid. Draw to an end that the snap dep holds at a guide at x=43. The behavior's answer is suppressed and the preview ends at x=43. Hold Space and move two units right with the start unsnapped. The carried proposal ends at x=45, but the carry marks it unheld and the same behavior can round it to x=50. The shape grows during a translation that should have preserved its width.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/session.ts
- size: design
- cause: carry records the snapped reach without its hold state
- confidence: sure

## A failed anchor setup leaves started insert behaviors running
- where: packages/editing/src/actions/insert/session.ts:182 (pressStart)
- scenario: An insert behavior starts a timer and shifts the press anchor when a custom snap dep offers no held target. Reanchoring closes the press snap session, whose end callback can throw. The insert never returns a handle, and the catch closes snapping without calling the already-started behavior's onCancel or onSettled. A timer cleaned up by those callbacks survives the failed start.
- evidence: read
- severity: low
- fix:
- size: function
- cause: behavior startup cleanup covers throws inside onStart only
- confidence: sure

## A rejected Space frame still moves the insert to another page
- where: packages/editing/src/actions/insert/frame.ts:89 (carryStart)
- scenario: Draw a shape on one page, hold Space, and drag across the page boundary on a frame where an onMove behavior returns a non-finite endpoint, as exercised by insert.reposition.test.ts. Release at that position without another accepted move. The preview endpoints and committed geometry come from the prior accepted frame, but the insert site now chooses the second page. The node should land on the page of the accepted shape.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/action.ts
- size: design
- cause: landing site advances before frame validation
- confidence: sure

## The quantized landing preview drops the factory's original pose offset
- where: packages/editing/src/actions/insert/lands.ts:36 (insertLanding)
- scenario: Register a custom insert factory that returns a pose 20 units right of the drag box. If the unquantized node would start at x=33 and the stored quantizer moves it to x=30, the landing preview starts at x=10 because it applies the three-unit correction to the drag box's x=13. The landing preview should mark x=30, where the node will commit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: quantization delta is applied to the drag extent instead of using the measured landing
- confidence: sure

## A radial minimum discards an end's snap landing even when the shape already exceeds the minimum
- where: packages/editing/src/actions/insert/shape.ts:94 (insertShape)
- scenario: Draw a from-center hexagon horizontally to a snapped end 100 units from the start, with a 20-by-20 minimum. The radius already exceeds the minimum, so the preview and the 2D path still use the original aim. The independent axis floors move InsertEnds.end off that aim in y and erase its landing. A footprint dep such as createInsert3dDep then casts a different endpoint instead of using the exact snapped landing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: radial extent clamping is also applied as a rectangular endpoint clamp
- confidence: sure

## An exception in a post-insert hook restores the retired selection after a successful insert
- where: packages/editing/src/actions/insert/commit.ts:55 (commitInsert)
- scenario: Start with another mark selected and draw a text node. The default insert dep applies the insert and selection batch before running the text factory's inserted hook, which calls the textEdit dep. If a consumer's implementation throws opening the editor, the node and history entry already exist, but the insert treats the throw as an uncommitted draw, reselects the old mark and calls onSettled(false). Click placement has the same selection problem when a factory's inserted hook throws.
- evidence: read
- severity: medium
- fix: packages/editing/src/deps/insert.ts, packages/editing/src/actions/insert/placeAction.ts
- size: design
- cause: post-commit hook exceptions share the insert failure path
- confidence: sure

## A move exception during Space carry makes the next move apply the same translation twice
- where: packages/editing/src/actions/insert/action.ts:82 (step)
- scenario: Draw from (10,10) to (60,40), hold Space and move to (90,70). A behavior throws in onMove after carryStart has advanced the site and start by (30,30). The dispatcher logs the exception and keeps the gesture. The next move to (100,80) carries (40,40) from the old frame's pointer, leaving the shape (30,30) ahead of the total pointer movement. Carry state and its pointer need to advance together.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/frame.ts
- size: function
- cause: carry mutates the session before the pointer update that a thrown move skips
- confidence: sure

## Shift-wheel can change the committed extent after the last behavior frame
- where: packages/editing/src/actions/insert/action.ts:124 (onEnd)
- scenario: A polygon insert behavior caches its latest proposed bounds in onMove to use when deciding whether to claim or veto the release. Stop the pointer, rotate the polygon with Shift-wheel, then release at the same coordinates with Shift still held. The overlay and normal commit use the new rotation, while the behavior's last proposed bounds are for the old rotation. A behavior enforcing a container boundary can approve a shape that now protrudes.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/rotateAction.ts, packages/editing/src/actions/insert/live.ts
- size: design
- cause: wheel updates overlay geometry without refreshing or invalidating the behavior frame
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
