## Aim helpers reset an explicitly configured viewport up vector
- where: packages/kernel3d/src/aim.ts:102 (aimOf3d), packages/kernel3d/src/aim.ts:132 (aimSpace3d)
- scenario: Pass a viewport with `up: { x: 0, y: 0, z: 1 }` and omit the third argument. The frustum and pane target are calculated in a +y-up frame, even though the supplied viewport renders and casts rays in a +z-up frame. The helpers should honor the viewport's up vector unless an option overrides it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing viewport up fallback
- confidence: sure

## A collapsed source pane produces a repeated-point outline in a 3D target
- where: packages/kernel3d/src/aim.ts:46 (frustumOf), packages/kernel3d/src/aim.ts:112 (aimOf3d)
- scenario: Collapse a source pane to width zero while it remains marked in a second 3D pane that can see the source eye. Every corner ray is null, so the far rectangle becomes four copies of the eye. The target projects them successfully and the source advertises an outline despite having no visible frustum.
- evidence: read
- severity: low
- fix:
- size: function
- cause: failed corner rays replaced with the eye
- confidence: sure

## A camera-parallel axis handle can start an unconstrained move
- where: packages/kernel3d/src/axisMove/action.ts:147 (alongAxis), packages/kernel3d/src/axisMove/handles.ts:81 (axisHandles)
- scenario: At yaw and pitch zero in a 600 px-high pane, select a node about 3 world units to the right of the target at camera distance 10. Its +z arrow projects sideways by more than 12 px because the node is off center. Drag that arrow with no host snap dep. The fallback session cannot construct a camera-facing plane for +z and returns the raw pointer without a landing. The pose descriptor interprets it as an ordinary level move, which can change x when only z should change.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/session3d.ts
- size: function
- cause: handle visibility and axis cast disagree on degeneracy
- confidence: sure

## Axis drag accepts a host landing that violates the chosen axis
- where: packages/kernel3d/src/axisMove/action.ts:147 (alongAxis)
- scenario: A host supplies a snap dep that implements ordinary move snapping with exact 3D landings and ignores the optional `along` request. Drag the y handle and have the dep return a valid landing with a nonzero x displacement. The wrapper forwards it and the pose descriptor applies x. If the host cannot supply a landing on y, the unsourced axis session should determine the move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: landing presence treated as proof of axis compliance
- confidence: sure

## Dragging a perspective axis arrow away from its center changes the drag gain
- where: packages/kernel3d/src/axisMove/action.ts:95 (createAxisMove)
- scenario: Orbit to a three-quarter view and press near the tip of an x arrow whose depth changes along the shaft. Move the pointer to the projection of that grabbed world point translated one unit along x. The action feeds the snap session a pointer delta that the session applies at the projected center of the lead box. Those two points have different perspective scales, so the selection moves by a different amount and the grabbed point drifts away from the cursor.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/session3d.ts
- size: design
- cause: perspective drag is cast from the box center instead of the press
- confidence: sure

## The arrowhead hit slop is measured from its centerline
- where: packages/kernel3d/src/axisMove/handles.ts:116 (axisHandleAt)
- scenario: Press just outside a base corner of the default 14 px head, about 2 px from the triangle and 7 px from its centerline. The point is outside the triangle and the shaft-to-tip distance exceeds the default 6 px threshold, so the arrow misses a press within its documented hit slop.
- evidence: read
- severity: low
- fix:
- size: function
- cause: triangle edge distance omitted from hit testing
- confidence: sure

## A pane origin is subtracted twice from routed dolly anchors
- where: packages/kernel3d/src/cameraDep.ts:20 (Camera3dDep), packages/kernel3d/src/actionParamSchema.ts:7 (DollyParams)
- scenario: Give a routed CanvasView 800 px width and a dep origin of x=300. Wheel or pinch in WebKit at the pane center. The dispatcher already emits view-local x=400 for both channels, but the camera action subtracts the origin again and zooms around x=100, panning a centered target sideways. The public anchor contracts describe a different coordinate space from the dispatcher.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/tools.ts, packages/kernel3d/src/createCameraDep.ts
- size: design
- cause: view-local anchors treated as canvas-local
- confidence: sure

## Disabling trackpad pinch still handles ctrl-wheel with mod-wheel enabled
- where: packages/kernel3d/src/cameraRig.ts:47 (createCameraRigActions)
- scenario: Configure `{ wheel: 'mod', trackpadPinch: false }` on Windows or Linux and pinch a trackpad that emits ctrl+wheel. The platform resolves mod to Ctrl, so the mod-wheel binding still captures the gesture and dollies, although trackpad pinch was disabled. The input forms need a distinguishable policy or an explicit contract for their overlap.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/cameraBindings.ts
- size: design
- cause: mod-wheel and synthesized pinch match the same input
- confidence: sure

## Rounded world positions can zero out camera orientation
- where: packages/kernel3d/src/camera.ts:116 (cameraBasis), packages/kernel3d/src/camera.ts:163 (cameraFrame)
- scenario: Create a camera at yaw and pitch zero with target z=1e16 and distance 0.5. The rounded eye and target coincide. The forward vector becomes zero and the eye-relative view matrix is singular, even though the camera's orientation is known from its angles and its distance is positive.
- evidence: read
- severity: low
- fix:
- size: function
- cause: orientation reconstructed by subtracting rounded world positions
- confidence: sure

## Infinite pitch input rotates the camera to a pole limit
- where: packages/kernel3d/src/camera.ts:220 (orbitBy)
- scenario: Call `orbitBy(camera, 0, Infinity)` on a level camera. The clamp turns the infinite pitch into `MAX_PITCH` before the finiteness check, so the camera rotates almost vertically instead of holding its previous orientation as documented for nonfinite turns.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pitch clamped before the nonfinite check
- confidence: sure

## Files read

packages/kernel3d/src/actionParamSchema.ts
packages/kernel3d/src/aim.ts
packages/kernel3d/src/axisMove/action.ts
packages/kernel3d/src/axisMove/handles.ts
packages/kernel3d/src/camera.ts
packages/kernel3d/src/cameraBindings.ts
packages/kernel3d/src/cameraDep.ts
packages/kernel3d/src/cameraRig.ts

<!-- done: 10 findings, files read: 8 -->
