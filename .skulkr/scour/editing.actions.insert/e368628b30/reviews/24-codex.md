## A failing initial params thunk leaks the press's snap and behavior lifecycle
- where: packages/editing/src/actions/insert/session.ts:203 (beginInsert)
- scenario: A host uses a thunk to resolve rectangle tool options and the thunk throws at engagement. The press has already cleared selection, opened the start snap and called the behaviors' onStart. The initial frame resolves the thunk outside both start cleanup guards. The dispatcher receives no handle to close, so the old selection stays cleared, snap marks can remain and any onStart resources are left alive. A failed start should unwind them.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/session.ts
- size: function
- cause: initial frame construction outside start cleanup
- confidence: sure

## A destination change updates the end snap while leaving the start attached to the old container
- where: packages/editing/src/actions/insert/frame.ts:56 (resizeFrame)
- scenario: Start a line on a guide in group A, then switch the live insert destination to group B as in insert.liveParent.test.ts. Resize or release without using Space. The end session reopens with B, but the origin, the start's held flag and its landing still come from A. The line can commit into B with the old start's snap metadata and Shift can constrain it about the old guide. Both endpoints should use the destination that the insert will land in.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/frame.ts, packages/editing/src/actions/insert/session.ts
- size: function
- cause: parent changes rekey only the end snap
- confidence: sure

## A rejected frame leaves the release callback reading a rejected pointer and modifiers
- where: packages/editing/src/actions/insert/frame.ts:202 (restoreFrame)
- scenario: Extend the refused-move case in insert.release.test.ts so the move at (60,50) holds Alt and the release callback reads ctx.pointer and ctx.modifiers before choosing its ops. The rejected move restores ctx.current to (40,30), while ctx.pointer still reports (60,50) and Alt is still set. The release callback can act on a different location and mode from the frame being committed.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/frame.ts, packages/editing/src/actions/insert/action.ts
- size: function
- cause: rollback restores endpoints only
- confidence: sure

## A behavior can dislodge an end after a re-snap has attached it to a target
- where: packages/editing/src/actions/insert/frame.ts:60 (resizeFrame)
- scenario: Shift-draw a line whose initial 15-degree ray misses a port. The first behavior moves the start so the new ray meets that port. The re-snap places and holds the end on the port, but a second behavior's ordinary endpoint rounding overrides it because the chain still tests the original unheld outcome. A target on the new ray should have the same priority as a target on the initial ray.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/frame.ts
- size: function
- cause: held flag remains from the first snap outcome
- confidence: sure

## Repositioning can leave an explicit radial center behind when a behavior moves the start
- where: packages/editing/src/actions/insert/frame.ts:121 (carryFrame)
- scenario: Combine the explicit-center polygon from insert.carryFrame.test.ts with that file's behavior that offsets the carried start by five units vertically. The frame's endpoints move by the pointer step plus the five units, but the actual polygon is built from the explicit center shifted only by the snapped origin's delta. The behavior's start answer should translate the whole polygon.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/insert/frame.ts
- size: function
- cause: explicit center translation excludes behavior displacement
- confidence: sure

## The landing preview fits to coordinates from the wrong parallax plane
- where: packages/editing/src/actions/insert/lands.ts:35 (insertLanding)
- scenario: With stored grid quantization enabled, start a rectangle on one page and carry it onto a page on a different parallax plane. The insert dep's peek returns the pose in the destination layer's coordinates. insertLanding compares and returns those coordinates directly as an extent in the drag's original plane. The overlay then transforms that extent out of the original plane, so its landing ghost and the behavior proposal can be offset or scaled from the actual stored rectangle.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/lands.ts, packages/editing/src/actions/insert/session.ts
- size: function
- cause: destination-plane bounds used as drag-plane bounds
- confidence: sure

## Panning before a last-operation edit can move the replayed polygon
- where: packages/editing/src/actions/insert/action.ts:162 (replay)
- scenario: Drag a polygon across two pages on different parallax layers using Space and commit it on the second page. Pan the camera, then change its side count in the last-operation panel. Replay pins the parent but passes the old source-plane endpoints through commitInsert, which reads the current source plane. The insert dep converts them through the current destination plane as well. The relative offset of the planes has changed with the pan, so changing sides moves the polygon in its destination page. The edit should replay at the original location on that page.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/action.ts, packages/editing/src/actions/insert/commit.ts, packages/editing/src/deps/insert.ts
- size: design
- cause: replay stores source coordinates without the original destination conversion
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
