## Aims discard the viewport's explicitly configured up direction
- where: packages/kernel3d/src/aim.ts:102 (aimOf3d)
- scenario: Pass a viewport configured with Z-up, as accepted by projectPoint, into aimOf3d and aimSpace3d without a separate up override. Both replace the viewport's Z-up with Y-up, so the outline and pointer mapping describe a differently oriented camera from the one rendering the pane. The same viewport should describe the same camera.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: default overrides viewport configuration
- confidence: sure

## The axis handle hit margin skips the sides of the arrowhead
- where: packages/kernel3d/src/axisMove/handles.ts:116 (axisHandleAt)
- scenario: Press just outside a default arrowhead's base corner, 8 px sideways from the shaft at the base. The corner is 5.6 px from the shaft, so the press is within 2.4 px of the head and should take the handle at the default 6 px tolerance. The triangle test misses and the centerline distance rejects the press.
- evidence: read
- severity: low
- fix:
- size: function
- cause: head exterior measured from shaft
- confidence: sure

## An off-center depth handle can be drawn and claimed even though the axis drag cannot resolve it
- where: packages/kernel3d/src/axisMove/handles.ts:84 (axisHandles)
- scenario: Use the default level camera at (0, 0, 10) in an 800×600 pane and select a unit box centered at (3, 0, 0). The positive Z segment grows outward in perspective by about 27 px and gets a handle. The snap session's facingAlong uses camera forward, exactly parallel to Z, so neither 3D session gets a drag plane. The move falls back to a level translation and can move X when dragging the Z arrow. A usable perspective-depth handle should move Z, and an unresolved handle should not claim a drag.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/session3d.ts
- size: function
- cause: projected handle and drag plane disagree on axis visibility
- confidence: sure

## Multi-selection axis drags measure pointer motion at the wrong depth
- where: packages/kernel3d/src/axisMove/handles.ts:74 (axisHandles)
- scenario: With a level camera, select equal-size boxes at depths 5 and 15, with the farther box as the lead, then drag the selection's X handle without snap sources. The arrow is drawn at depth 10, the center of the combined bounds, but createSession3d casts the delta at the lead box's depth of 15. A horizontal drag gives 1.5 times the displacement needed at the handle, so the handle moves 1.5 times as far as the pointer. Draw and measure the drag at the same center.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/session3d.ts
- size: function
- cause: group handle and snap session use different anchors
- confidence: sure

## An opaque host snap landing bypasses the axis fallback
- where: packages/kernel3d/src/axisMove/action.ts:148 (alongAxis)
- scenario: Supply a custom SnapDep that returns a screen snap with landing: { x: 4 }, which the opaque SnapOutcome.landing type permits. Drag the Y handle diagonally. The wrapper accepts the landing simply because it exists, but the 3D pose descriptor rejects it because it lacks from/to Vec3s and falls back to a level move. The Y drag should use the unsourced axis landing when the host cannot supply a compatible 3D landing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: presence used as landing compatibility check
- confidence: sure

## A collapsed source pane returns a degenerate 3D outline
- where: packages/kernel3d/src/aim.ts:112 (aimOf3d)
- scenario: Collapse a source pane to width 0 and display its aim in a second 3D pane that can see the source camera's eye. Every corner ray fails, so frustumOf substitutes the eye at all four corners and outlineIn returns four copies of the same projected point. The source pane shows no region and outlineIn should return null.
- evidence: read
- severity: low
- fix:
- size: function
- cause: failed corner rays replaced by a drawable point
- confidence: sure

## The camera dep's canvas-local origin shifts already view-local dolly anchors
- where: packages/kernel3d/src/cameraDep.ts:23 (Camera3dDep.origin)
- scenario: In a CanvasView whose left edge is 200 px into its canvas, implement origin() as documented and wheel or WebKit-pinch at pane-local x=100. Both dispatcher channels already report x=100 via toViewLocal, but camera.dolly subtracts 200 again, anchoring at x=-100. The point under the pointer should stay fixed at x=100.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/tools.ts, packages/kernel3d/src/actionParamSchema.ts, packages/kernel3d/src/createCameraDep.ts
- size: function
- cause: camera dep contract predates view-local routing
- confidence: sure

## Disabling the rig's wheel still dollies on Ctrl+mouse-wheel
- where: packages/kernel3d/src/cameraRig.ts:48 (createCameraRigActions)
- scenario: Configure wheel: false to leave the mouse wheel to the host and keep the default trackpadPinch setting. Hold Ctrl and scroll a physical mouse wheel. DOLLY_TRACKPAD_PINCH matches the same wheel event and consumes it, even though the rig documents wheel: false as never dollied. The option cannot independently turn off this wheel input while keeping Ctrl+wheel pinch emulation.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/cameraBindings.ts
- size: design
- cause: physical wheel and trackpad pinch share a binding
- confidence: sure

## Creating an exact top-down orbit camera yields a singular view
- where: packages/kernel3d/src/camera.ts:56 (createCamera)
- scenario: Initialize an overhead view with createCamera({ pitch: Math.PI / 2 }). The constructor passes the pitch straight through. Its eye lies on the up axis within lookAt's tolerance, so cameraFrame returns a singular view and picking fails until a gesture clamps the camera. A top-down starting pitch should produce a usable camera immediately, for example by applying the same pole limit at creation.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: constructor leaves pole pitch unclamped
- confidence: sure

## An infinite pitch delta moves the camera despite orbitBy's finite-input contract
- where: packages/kernel3d/src/camera.ts:220 (orbitBy)
- scenario: Pass deltaYaw=0 and deltaPitch=Infinity to orbitBy on a level camera, such as an unbounded programmatic turn. clampCamera changes Infinity to MAX_PITCH before heldFinite can detect it, so the camera jumps to the pole limit instead of remaining level as documented.
- evidence: read
- severity: low
- fix:
- size: line
- cause: finiteness checked after clamping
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
