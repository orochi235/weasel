## A throw after press setup leaves the insert's snap and behaviors open
- where: packages/editing/src/actions/insert/session.ts:203 (beginInsert)
- scenario: A binding's params thunk throws when the initial frame reads it, after a successful press snap and behavior onStart. The action returns no handle, the snap is never closed, the behaviors never cancel or settle, and the prior selection stays cleared. The failed press should unwind all three.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: initial frame construction outside press cleanup
- confidence: sure

## Adjusting a polygon or star restores the selection the original insert cleared
- where: packages/editing/src/actions/insert/action.ts:162 (replay)
- scenario: Select a node, draw a polygon, and adjust Sides in the last-operation panel. The keeper undoes the original entry and restores the pre-gesture selection before replay. Replay calls commitInsert directly, so clearedSelection sees the restored selection and omits the selection op. The replacement entry leaves the old node selected and loses the original insert's selection change.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/commit.ts
- size: function
- cause: mismatched plane for destination lookup
- confidence: sure

## A behavior's landing preview drops the snap's endpoint metadata
- where: packages/editing/src/actions/insert/frame.ts:30 (behaviorProposer)
- scenario: On a stored-grid scene a consumer's insert dep uses the snap landing payload to choose the pose in peek and commit. A drag with a snap payload passes it to the overlay and commit, while the behavior proposal calls peek without either landing, so onMove can get the wrong landing bounds for the same endpoints.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: proposal built without frame landings
- confidence: sure

## Quantized landing bounds use the destination layer's coordinates
- where: packages/editing/src/actions/insert/lands.ts:35 (insertLanding)
- scenario: With a stored grid, draw in a plane different from the destination layer's plane. The kit dep's peek returns the node in destination-layer coordinates, and sceneWorldUnder composes the parent there. The result is compared with and returned to the preview and behaviors in the gesture plane without conversion, so both can show a shifted landing and can report a move even when quantization changes nothing.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/session.ts
- size: function
- cause: missing destination-to-gesture plane conversion
- confidence: sure

## Releasing Space can resize a shape while the pointer stands still
- where: packages/editing/src/actions/insert/frame.ts:56 (resizeFrame)
- scenario: Snap a line's end to a nearby guide, then hold Space and move it a pixel away while snapping leaves the start free. The carry translates the line and leaves its end off the guide. Release Space and then the pointer without moving. The final resize frame sends the carried endpoint through snapping again, which pulls it back onto the guide and shortens the line. Resuming without pointer motion should preserve the carried shape.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/repositionAction.ts, packages/editing/src/actions/insert/live.ts
- size: function
- cause: resuming always reapplies endpoint snap
- confidence: sure

## A snap acquired after a behavior moves the start can be overwritten by a behavior
- where: packages/editing/src/actions/insert/frame.ts:71 (resizeFrame)
- scenario: Constrain a line with Shift near a snap target that the original ray misses. A behavior shifts the unheld start so the new constraint ray hits the target. The end is snapped again, but the code still uses the first snap's unheld flag, so this behavior or a later one can replace the newly held current point.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resnap discards the new held flag
- confidence: sure

## A carried explicit radial center ignores a behavior's translation
- where: packages/editing/src/actions/insert/frame.ts:121 (carryFrame)
- scenario: Bind a polygon with an explicit center and radius as documented, and use a carry behavior to clamp its proposed start at a boundary. Carry past the boundary with Space held. The frame's endpoints obey the clamped start, but its accumulated displacement follows the unclamped origin, so insertShape draws and commits the polygon's center past the boundary.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: radial displacement calculated before start behaviors
- confidence: sure

## A rejected resize can leave snap guides for the discarded point
- where: packages/editing/src/actions/insert/frame.ts:202 (restoreFrame)
- scenario: Drag a line and then move over a new guide. The snap session publishes the new guide before an onMove behavior throws. The action retains the previous endpoint but restoreFrame does nothing to the snap session on a resize, so the canvas shows the new guide beside the old geometry until another snap or teardown.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/snap/spanSnap.ts
- size: design
- cause: rollback leaves the snap session's published state
- confidence: sure

## Release behaviors can see the pointer and modifiers from a refused frame
- where: packages/editing/src/actions/insert/frame.ts:202 (restoreFrame)
- scenario: Extend the refused-move case in insert.release.test.ts so the rejected point also holds Alt and the onEnd behavior reads ctx.pointer or ctx.modifiers. The release at the rejected point skips a resize retry, so the behavior receives the prior accepted current point together with the rejected pointer and Alt state. It can commit a replacement based on a frame that the insert rejected.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/session.ts
- size: function
- cause: rollback restores endpoints without the behavior's input context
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
