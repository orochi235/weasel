## Aim helpers replace the viewport's up axis with +y

- where: packages/kernel3d/src/aim.ts:102 (aimOf3d), packages/kernel3d/src/aim.ts:132 (aimSpace3d)
- scenario: Pass a Z-up viewport obtained from viewportOf to either helper without a third argument. The frustum faces the direction of a Y-up camera, and the target space projects and raycasts against Y-up instead of using the supplied viewport's camera and ground.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: Default up overrides the supplied viewport
- confidence: sure

## Hit tolerance leaves gaps beside wide arrowheads

- where: packages/kernel3d/src/axisMove/handles.ts:116 (axisHandleAt)
- scenario: With a horizontal 80 px arrow and the default head length, press just outside a base corner, 1 px away from the triangle and 6.6 px from the shaft's centerline. The press misses at the default 6 px tolerance even though it is within 6 px of the head.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Head proximity measured only against the centerline
- confidence: sure

## Multi-selection axis drags use the lead node's screen position instead of the handle's

- where: packages/kernel3d/src/axisMove/action.ts:95 (createAxisMove)
- scenario: With a level camera looking down Z, select two cubes at different depths and drag the X handle. The handle is drawn at the selection's combined center, but the delegated snap session converts pixels to world units on the plane through the first cube's center. The handle travels less than the pointer when that cube is nearer, and farther when it is deeper. Reversing selection order changes the distance moved by the same drag.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/session3d.ts
- size: function
- cause: Draw and drag use different axis origins
- confidence: sure

## An off-center handle parallel to the camera can claim a drag that moves off its axis

- where: packages/kernel3d/src/axisMove/handles.ts:82 (axisHandles), packages/kernel3d/src/axisMove/action.ts:148 (alongAxis)
- scenario: Use the default level camera at (0, 0, 10) with an 800×600 pane and select a cube at (3, 0, 0). Perspective makes its positive Z arrow extend about 27 px radially, so the gizmo draws and hits it. The Z axis is parallel to the camera's forward vector, so both 3D snap sessions fail to construct a cast plane and the move receives a raw screen delta. Moving the pointer horizontally can translate the cube on X rather than Z.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/session3d.ts
- size: function
- cause: Handle visibility and axis cast use different criteria, with unconstrained fallback
- confidence: sure

## Axis handles appear for selections beyond the camera's far clip plane

- where: packages/kernel3d/src/axisMove/handles.ts:75 (axisHandles)
- scenario: Select a cube centered at (0, 0, -20) with the camera at (0, 0, 10) and far set to 15. The cube is clipped, but the X and Y arrows still project near the center of the pane and can claim a drag over visible geometry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Handle projection only rejects the near plane
- confidence: sure

## WebKit pinch bindings offset their zoom anchor twice in inset panes

- where: packages/kernel3d/src/cameraRig.ts:49 (createCameraRigActions), packages/kernel3d/src/cameraDep.ts:23 (Camera3dDep.origin)
- scenario: Enable trackpad pinch for a pane at canvas x=200 and give its camera dep that origin for wheel anchoring. WebKit's pinch channel already delivers view-local clientX. The rig sends that pinch to the same immediate dolly action as wheel input, which subtracts 200 again. Pinching at the center of the pane shifts the camera target sideways instead of holding the center fixed.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/tools.ts
- size: function
- cause: Wheel and WebKit pinch anchors use different coordinate spaces
- confidence: sure

## Orbit and dolly clamp camera fields the gesture does not control

- where: packages/kernel3d/src/camera.ts:220 (orbitBy), packages/kernel3d/src/camera.ts:229 (dollyBy)
- scenario: Initialize a large-scene camera at distance 800. Its first small orbit using the default limits also jumps its distance to 500. Conversely, dolly a camera pitched at 0.8 radians with a current maxPitch of 0.5 and it abruptly tilts to 0.5. The tilt also invalidates dollyToward's anchor correction, which assumes the same screen plane before and after zooming.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Both operations apply the full orbit clamp
- confidence: sure

## An empty source pane produces a collapsed marker in another 3D pane

- where: packages/kernel3d/src/aim.ts:47 (frustumOf), packages/kernel3d/src/aim.ts:112 (aimOf3d)
- scenario: Read the aim of a pane whose width drops to zero while it is hidden or being laid out. Each ray fails and each corner becomes the source eye. If that eye is visible in another 3D pane, outlineIn returns four identical pixels instead of null for the unavailable outline.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Failed corner rays replaced with a drawable position
- confidence: sure

## A tilted world's aim projects and unprojects on different planes

- where: packages/kernel3d/src/aim.ts:134 (aimSpace3d), packages/kernel3d/src/aim.ts:141 (aimSpace3d.project), packages/kernel3d/src/aim.ts:145 (aimSpace3d.unproject)
- scenario: Use up = (0, 1, 1) with a camera looking down at the origin. A ray hitting real ground at (0, -2, 2) unprojects to aim coordinates (0, 2, 0). Projecting those coordinates uses world (0, 0, 2), which lies above the real ground and generally appears at a different pixel. A 2D marker consequently appears on a different plane from the one used to drag it.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/ground.ts
- size: design
- cause: Projection flattens to a cardinal plane while raycasting uses the tilted plane
- confidence: sure

## GPU camera orientation loses precision when orbiting close to a far-away target

- where: packages/kernel3d/src/camera.ts:163 (cameraFrame), packages/kernel3d/src/camera.ts:117 (cameraBasis), packages/kernel3d/src/camera.ts:136 (cameraView)
- scenario: Orbit around (1e15, 0, 1e15) at distance 0.5, yaw π/6, and pitch 0. The intended horizontal offset is about (0.25, 0.433), but addition to the target rounds it to (0.25, 0.375). The eye-relative GPU frame reconstructs its heading from this rounded offset, turning several degrees away from the yaw that cameraBasis.right and panBy use.
- evidence: read
- severity: low
- fix:
- size: function
- cause: View axes reconstructed from world-space subtraction
- confidence: sure

## Axis moves accept snap landings the 3D pose descriptor cannot use

- where: packages/kernel3d/src/axisMove/action.ts:148 (alongAxis)
- scenario: Supply a custom snap dep that answers a drag with a snapped screen point and an opaque 2D landing such as { x: 4, y: 5 }. The wrapper takes that answer and skips its own 3D axis cast. The 3D pose descriptor rejects the landing and treats the snapped pixel delta as a level move, so dragging the vertical handle can shift the object on the ground.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: Any defined landing passes the fallback check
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

<!-- done: 11 findings, files read: 8 -->
