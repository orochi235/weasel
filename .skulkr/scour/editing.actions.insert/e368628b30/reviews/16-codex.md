## Space can resize a snapped shape as soon as resizing resumes
- where: packages/editing/src/actions/insert/frame.ts:119 (nextFrame)
- scenario: On a 10-unit grid, press at (0,0), draw to (34,20), carry to (47,30), and release Space. The carried box runs from (10,10) to (40,30). Move one unit right to (48,30). The end jumps to (50,30) although the pointer did not cross a grid boundary. Resizing should resume from the carried end.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/repositionAction.ts, packages/editing/src/actions/insert/live.ts
- size: design
- cause: no pointer-to-end offset when leaving carry
- confidence: sure

## Repositioning can change the extent a behavior gave the shape
- where: packages/editing/src/actions/insert/frame.ts:71 (shapeEndpoints)
- scenario: Bind a behavior that constrains the current point to an absolute guide at x=60. Draw an unsnapped rectangle from (10,10) to that guide, then hold Space and move right 10. The start moves to x=20 but the behavior sets the end back to x=60, shrinking the width to 40. Carrying the displayed rectangle should keep its width at 50 and move the end to x=70.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/session.ts
- size: design
- cause: carry keeps proposed reach and reruns resize behaviors
- confidence: sure

## A start-only behavior can pull a constrained line off a held end target
- where: packages/editing/src/actions/insert/frame.ts:66 (shapeEndpoints)
- scenario: With Shift held, draw a horizontal line from an unsnapped start to a point target on its horizontal axis. Bind a behavior that moves the start up 10 units. The first snap holds the end at the target, but the unconditional second snap uses the shifted origin. The old end target can now be outside the constrained subspace and the line misses it. A held end should keep the priority given to it by this action.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: end reprojection ignores the held result
- confidence: sure

## Click placement rejects axis-aligned lines
- where: packages/editing/src/actions/insert/placeAction.ts:62 (placeAction run)
- scenario: Bind a click to place with kind 'line' and size { width: 100, height: 0 }. The click returns before opening the insert dep. This is the natural size of a horizontal line and insertShape and isCommittableExtent already support it on the drag path.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: two-dimensional size check applied to a line
- confidence: sure

## A canceled draw can restore a selection over a newer one
- where: packages/editing/src/actions/insert/session.ts:62 (restoreSelection)
- scenario: Start a draw with A selected. While the drag is live, a host's selection control selects B. Cancel with Escape. The action overwrites B with A even though B was selected after the action cleared A. Restore the selection the action cleared only while that clear still owns the selection state.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/commit.ts, packages/editing/src/actions/insert/placeAction.ts
- size: design
- cause: unconditional rollback of a shared selection
- confidence: sure

## Changing the destination leaves the start snapped to the old container
- where: packages/editing/src/actions/insert/session.ts:164 (pressStart)
- scenario: Press near a snap target scoped to group A so it holds the start. Switch the insertion destination to group B during the draw, as in insert.liveParent.test.ts. Even after another move, only the end opens a session under B. The start stays at A's target and frame.ts still refuses a behavior's start override because that old target is marked held. Resolve the start's snap and held state against the new destination.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/frame.ts, packages/core/src/domains/snap/spanSnap.ts
- size: design
- cause: destination revalidation only on the end leg
- confidence: sure

## Insert copies use the wrong plane for a parallax ancestor
- where: packages/editing/src/actions/insert/action.ts:100 (overlay)
- scenario: Insert into a nested group on the normal plane under a container whose parallax plane is zoomed differently and whose copies translate by 100 units. The insert overlay composes the ancestor's translation directly into the insert plane. The scene draws that copy using the ancestor's own plane, so the preview copy and the committed copy appear at different screen offsets. The ghost renderer's underCopiesAbove shows how the existing copy levels carry their originating layers into the transform.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/copiesAbove.ts
- size: function
- cause: ancestor copy transforms composed without plane conversion
- confidence: sure

## The last-operation panel can move a polygon into a different container
- where: packages/editing/src/actions/insert/action.ts:142 (replay)
- scenario: Draw a polygon in group A. Change the live insertInto target to group B without a history edit, then change Sides in the last-operation panel. Replay reuses the screen geometry and site point but calls the insert dep again with no captured destination. The dep reads the live insertInto target and inserts into B. A side-count edit should keep the original destination or fail if it can no longer use it.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/commit.ts, packages/editing/src/deps/insert.ts, packages/core/src/interactions/actions/insertDeps.ts
- size: design
- cause: replay does not capture the committed insertion destination
- confidence: sure

## A snap teardown error after onStart skips behavior cleanup
- where: packages/editing/src/actions/insert/session.ts:182 (pressStart)
- scenario: Bind an onStart behavior that publishes a guide and moves the unsnapped start, with onCancel removing the guide. If the snap dep's start session throws during end, snap.anchor closes that session and throws after the behavior has started. The catch only closes snap state, and no action handle exists to cancel or settle the behavior. The guide stays published.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: startup failure after behavior activation bypasses cleanup
- confidence: sure

## A prior selection can hide the label of a behavior's insert
- where: packages/editing/src/actions/insert/commit.ts:48 (commitInsert)
- scenario: An insert behavior supplies an op labeled 'Create badge' without a binding label. With no prior selection that is the batch label. With a prior selection the action prepends a selection op labeled 'Insert', and readRunLifecycle then derives the history label from that bookkeeping op. The same creation should keep its label when it also clears a selection.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: history label derived after adding selection bookkeeping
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

<!-- done: 10 findings, files read: 14 -->
