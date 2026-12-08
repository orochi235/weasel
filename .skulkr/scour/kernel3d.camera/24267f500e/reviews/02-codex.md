## A tilted world's aim projects points onto a different ground plane than it unprojects
- where: packages/kernel3d/src/aim.ts:134 (aimSpace3d)
- scenario: Set up to (0, 1, 1) in a tilted world. Project aim point (0, 1, 0) through a camera looking down toward the origin. It becomes world point (0, 0, 1), although that point is above the plane y + z = 0. Unprojecting the resulting pixel intersects the actual ground and returns a different point. Height-zero aim points should lie on the same ground that unprojection and insertion use.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/ground.ts
- size: design
- cause: dominant-axis coordinate conversion for a tilted plane
- confidence: sure

## A collapsed source pane draws a degenerate 3D aim outline
- where: packages/kernel3d/src/aim.ts:47 (frustumOf)
- scenario: Use a zero-width viewport with the default camera, then draw its aim in a nonzero-width overview looking at the source eye. All four corner rays fail, so the far rectangle is four copies of the eye. The 3D outline path returns four identical pixels, even though the collapsed pane has no visible extent.
- evidence: read
- severity: low
- fix:
- size: function
- cause: failed corner rays replaced with the camera eye
- confidence: sure

## An axis handle can be drawn even when its drag cannot cast onto an axis plane
- where: packages/kernel3d/src/axisMove/handles.ts:82 (axisHandles)
- scenario: With the default level camera in a 200×100 pane, select a cube centered at (5, 0, 0). The positive z arrow projects visibly to the right, but the axis-drag session's facing plane has zero normal because camera forward is parallel to z. Dragging this visible handle produces no axis landing and falls through to the ordinary move delta. A visible handle should move along its displayed axis.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/session3d.ts, packages/kernel3d/src/axisMove/action.ts
- size: design
- cause: rendering uses perspective while casting uses global camera forward
- confidence: sure

## A multi-selection axis drag measures motion at the wrong depth
- where: packages/kernel3d/src/axisMove/action.ts:95 (createAxisMove)
- scenario: With the default camera, select two cubes on z = 0 and z = -10, with the nearer cube leading. Drag the selection's x arrow 20 pixels with snapping suspended. The arrow is laid out at the combined center on z = -5, but the wrapped snap session computes the displacement at the nearer cube's z = 0 plane. The combined center and handle move only about 13 pixels. The dragged handle should track the 20-pixel motion.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/session3d.ts
- size: function
- cause: drag plane through lead box instead of selection box
- confidence: sure

## Hit tolerance misses points just outside a wide arrowhead
- where: packages/kernel3d/src/axisMove/handles.ts:116 (axisHandleAt)
- scenario: Draw an 80-pixel horizontal handle with a 30-pixel head and use the default 6-pixel hit tolerance. A press one pixel outward from the head's base corner is within 6 pixels of the drawn triangle but more than 6 pixels from the centerline. The handle misses the press despite being within the documented head tolerance.
- evidence: read
- severity: low
- fix:
- size: function
- cause: exterior head distance measured to the centerline
- confidence: sure

## A toward-camera handle can be longer than its side-on length
- where: packages/kernel3d/src/axisMove/handles.ts:82 (axisHandles)
- scenario: Center a selection at the target of a level camera at yaw π/4 and use a 100-pixel-tall pane and the default 80-pixel length. The positive x arrow projects to about 106 pixels. The documented length is 80 pixels side-on and shorter when the arrow points toward the camera.
- evidence: read
- severity: low
- fix:
- size: function
- cause: projecting a world offset with the tip's reduced perspective depth
- confidence: sure

## Transform Again loses the vertical displacement of an axis move
- where: packages/kernel3d/src/axisMove/action.ts:96 (createAxisMove)
- scenario: Raise a selected cube using its y handle in a y-up world, then run Transform Again. The delegated move records only its screen dx/dy. Replay calls the pose descriptor without a 3D landing, so the cube stays at its current height and can shift across the ground instead of rising again.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/action.ts, packages/editing/src/actions/transformAgain/transformSelection.ts
- size: design
- cause: axis landing discarded by screen-space transform replay
- confidence: sure

## A camera dep's documented origin shifts the wheel and WebKit pinch anchors twice
- where: packages/kernel3d/src/cameraDep.ts:23 (Camera3dDep.origin)
- scenario: For a child pane 200 pixels from the canvas left edge, supply origin x = 200 as documented and wheel or pinch at the pane-local x = 100. Both dispatcher channels already send x = 100 via toViewLocal. The dolly subtracts 200 more and keeps the point at x = -100 fixed, so the scene slides under the pointer. DollyParams also describes the wheel coordinates as canvas-local.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/tools.ts, packages/kernel3d/src/createCameraDep.ts, packages/kernel3d/src/actionParamSchema.ts
- size: function
- cause: obsolete canvas-local input contract
- confidence: sure

## An infinite pitch delta moves the camera despite the non-finite turn guard
- where: packages/kernel3d/src/camera.ts:220 (orbitBy)
- scenario: Call orbitBy on the default camera with deltaYaw = 0 and deltaPitch = Infinity. It moves pitch to MAX_PITCH because clamping erases Infinity before heldFinite sees it. The documented result for a non-finite turn is the original camera.
- evidence: read
- severity: low
- fix:
- size: line
- cause: finite check after clamping pitch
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

<!-- done: 9 findings, files read: 8 -->
