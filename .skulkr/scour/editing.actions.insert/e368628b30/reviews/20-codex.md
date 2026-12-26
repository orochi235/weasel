## A constrained line can leave a snap target that was holding its end
- where: packages/editing/src/actions/insert/frame.ts:66 (shapeEndpoints)
- scenario: Bind a line behavior that nudges the start, then Shift-drag to a target that holds the end on the original angle. With the start free and the end held, the behavior can change the start. The final resnap uses a different angular origin and can drop the held target even though behaviors are supposed to leave held endpoints alone.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/frame.ts
- size: function
- cause: final resnap ignores held status
- confidence: sure

## A last-operation adjustment can delete the original polygon or star
- where: packages/editing/src/actions/insert/action.ts:142 (replay)
- scenario: Supply a polygon factory that returns null for shapes above a supported side count. Draw a supported polygon, then raise the count above that ceiling in the last-operation panel. The keeper undoes the original before replaying. The replay discards commitInsert's false result, so the keeper treats the empty replacement as successful and retires the original entry instead of restoring it.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/action.ts, packages/routing/src/interactions/actions/lastOperation.ts
- size: design
- cause: replay discards commit refusal
- confidence: sure

## Click placement accepts a zero-sized request when a minimum is supplied
- where: packages/editing/src/actions/insert/placeAction.ts:55 (placeAction run)
- scenario: Bind place with size {width: 0, height: 20} and minSize {width: 30, height: 20}. The action silently inserts a 30-by-20 node and clears selection. The making-shapes reference says a size that is not positive and finite places nothing.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/insert/placeAction.ts
- size: line
- cause: minimum applied before requested size validation
- confidence: sure

## The insert preview misses the shift that keeps a node on its page
- where: packages/editing/src/actions/insert/lands.ts:25 (insertLanding)
- scenario: In the existing paged-insert fixture, draw a rectangle from (102,20) to (107,40) in the gap with the pasteboard off. The preview stays at x=102 while the commit clamps it to x=99. Without a grid, insertLanding skips peek entirely. With one, it still adds only the difference between the already page-clamped peek and its quantized result.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/lands.ts, packages/editing/src/actions/insert/action.ts
- size: function
- cause: landing calculation measures only quantization delta
- confidence: sure

## A discarded move can erase the last accepted endpoint's exact snap landing
- where: packages/editing/src/actions/insert/action.ts:74 (step)
- scenario: Use a snap dep carrying exact host landings and the existing dropped-move test's pattern of a behavior returning a non-finite point on one move. Snap first to target A, then move to target B on the refused frame and release at that pointer. Geometry rolls back to A, but SpanSnap has already replaced its end outcome with B and releaseMoved sees the release as already tried. A host such as kernel3d receives A without its exact landing and casts the point back onto the ground instead.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/action.ts, packages/editing/src/actions/insert/frame.ts, packages/editing/src/actions/insert/session.ts
- size: design
- cause: accepted endpoints and mutable snap outcomes update independently
- confidence: sure

## A discarded Space move can still switch the insert's page
- where: packages/editing/src/actions/insert/frame.ts:89 (carryStart)
- scenario: Draw on page A and hold Space. Carry across to page B on a move the behavior rejects, using the same non-finite answer as insert.reposition.test.tsx, then release there. The last accepted rectangle is still on A, but carryStart already updated the site. The preview and commit now use page B, and with pasteboard off the node can be clamped onto B even though the drawn frame never moved there.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/action.ts, packages/editing/src/actions/insert/frame.ts
- size: design
- cause: placement site mutates before frame acceptance
- confidence: sure

## Click placement enlarges a line for its minimum but drops that minimum from the node
- where: packages/editing/src/actions/insert/shape.ts:56 (NO_MINIMUM)
- scenario: Place a line with size 20 by 20 and a 40 by 30 minimum. Place uses the minimum to enlarge the diagonal's bounding box, but insertShape drops minSize from extras, so the node does not retain it for resize as place documents.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/insert/placeAction.ts
- size: line
- cause: drag-only minimum exemption also used by place
- confidence: sure

## A snap teardown failure after behavior startup strands the behaviors
- where: packages/editing/src/actions/insert/session.ts:182 (pressStart)
- scenario: A behavior starts a subscription and shifts the start off the unsnapped press. The custom snap session's end throws when anchor drops the press session. All behavior starts already succeeded, so runBehaviorStart's unwind never runs. pressStart closes the snap and rethrows without canceling or settling the behaviors, and there is no returned handle to perform that cleanup.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/insert/session.ts
- size: function
- cause: cleanup covers failures inside behavior startup only
- confidence: sure

## A minimum-size check can discard the exact landing of a snap it accepted unchanged
- where: packages/editing/src/actions/insert/shape.ts:47 (reachMinimum)
- scenario: Draw from x=100.1 to a snap target at x=0.1 with a 20-unit minimum and a y span that also clears the minimum. The check recomputes the endpoint as start plus the difference, giving x approximately 0.09999999999999432 even though no extension was needed. SpanSnap requires exact coordinates to look up the landing, so a 3D host loses the target's exact position and casts onto the ground in its place.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/shape.ts
- size: line
- cause: reconstructing coordinates on axes that already met the minimum
- confidence: sure

## Space carries the drag box but leaves an explicitly centered polygon or star behind
- where: packages/editing/src/actions/insert/extras.ts:43 (buildExtras)
- scenario: Bind a corner-mode polygon with the documented center and radius fields, drag it out, then hold Space and move. The drag ends and placement site translate, but each frame reapplies the original center from params, so the preview and committed shape stay at that center. Carrying the shape can even change its destination page while leaving its geometry at the old position.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/insert/extras.ts, packages/editing/src/actions/insert/frame.ts, packages/editing/src/actions/insert/shape.ts
- size: design
- cause: fixed param center bypasses gesture translation
- confidence: sure

## The first resize after releasing Space can make the shape jump backward
- where: packages/editing/src/actions/insert/frame.ts:119 (nextFrame)
- scenario: With a 10-unit grid, press at x=4 so the start snaps to 0, and move to x=46 so the end snaps to 50. Hold Space and move by two units. The start snaps to 10 and the carried end becomes 60. Release Space and move another unit right, to x=49. Resizing snaps the absolute pointer back to 50 and shrinks the width from 50 to 40, even though the pointer moved in the growing direction. Resize should resume from the carried geometry.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/action.ts, packages/editing/src/actions/insert/frame.ts
- size: design
- cause: resize resumes from absolute pointer without the carry offset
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

<!-- done: 11 findings, files read: 14 -->
