## Axis handle hit tolerance excludes points near the edge of its arrowhead
- where: packages/kernel3d/src/axisMove/handles.ts:116 (axisHandleAt)
- scenario: For a horizontal handle from (0, 0) to (66, 0) with tip (80, 0) and base corners (66, ±5.6), a press at (66, 8) is 2.4 px from the head and should hit with the default 6 px tolerance. The point is outside the triangle and 8 px from the centerline, so the picker misses.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: outside-head distance uses only the centerline
- confidence: sure

## Aim helpers discard the viewport's configured up axis
- where: packages/kernel3d/src/aim.ts:102 (aimOf3d), packages/kernel3d/src/aim.ts:132 (aimSpace3d)
- scenario: Pass a viewport with up set to +Z and omit the optional aim options. The viewport draws with +Z up, but the aim computes a +Y-up frustum and its target projects points against the +Y ground plane. Aim outlines and drag positions disagree with the pane unless the caller repeats the setting.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: default up overwrites the given viewport's up
- confidence: sure

## A visible axis handle can start a move along a different axis
- where: packages/kernel3d/src/axisMove/handles.ts:82 (axisHandles), packages/kernel3d/src/axisMove/action.ts:148 (alongAxis)
- scenario: Use a level camera at (0, 0, 10) looking toward the origin and select a box centered at (3, 1, 0). Perspective makes its +Z handle project far enough from its center to pass the 12 px cutoff. The axis session rejects a Z plane normal because the camera forward vector is parallel to Z. With neither session returning a landing, the move receives raw pointer deltas and the pose descriptor translates on the box's horizontal level. Dragging the Z handle can change X while Z should be the only coordinate that changes.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/session3d.ts
- size: function
- cause: projected handle and drag plane disagree on axis visibility, and missing landings pass through unconstrained
- confidence: sure

## Multi-selection axis handles use a different drag depth from their snap session
- where: packages/kernel3d/src/axisMove/handles.ts:74 (axisHandles)
- scenario: With a level camera at (0, 0, 10), select equal boxes centered at (0, 0, 0) and (0, 0, 6), with the farther box as lead. Drag the displayed X handle horizontally with snapping suspended. The arrow is drawn at the union center at depth 7, but the drag converts pixels into world units at the lead box's depth of 10. The displayed handle advances by 10/7 of the mouse motion and slips away from the cursor.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/session3d.ts
- size: function
- cause: gizmo uses the union center while the axis cast uses the lead center
- confidence: sure

## Axis drag can prefer a landing computed through the wrong pane
- where: packages/kernel3d/src/axisMove/action.ts:95 (createAxisMove), packages/kernel3d/src/axisMove/action.ts:148 (alongAxis)
- scenario: Create an axis move for a side view and supply the ordinary surface snap dep built with createSnap3dDep(world), which reads the root viewport. Draw and hit the side view's X handle, then drag horizontally with both cameras level but the side view zoomed closer. The sourced snap session returns a valid X landing at the root view's scale, and the wrapper discards its side-view result. Even with snap targets suspended the handle moves the wrong distance.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/deps.ts, packages/core/src/interactions/actions/snapDep.ts
- size: design
- cause: the selected view is passed only to the fallback snap dep
- confidence: sure

## A wheel dolly loses its pointer anchor when the starting pitch is outside the orbit limits
- where: packages/kernel3d/src/camera.ts:261 (dollyToward)
- scenario: Start with a valid camera pitch of 0.6 radians and set maxPitch to 0.3 for orbit gestures, for example after restoring a camera bookmark or tightening the limits. Wheel at an off-center point. The dolly clamps the pitch to 0.3 but computes the target shift in the old screen plane, so the point under the cursor jumps during zoom instead of staying anchored.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: distance adjustment clamps pitch while anchor compensation assumes fixed orientation
- confidence: sure

## An infinite pitch delta moves the camera to a pole limit
- where: packages/kernel3d/src/camera.ts:220 (orbitBy)
- scenario: Call orbitBy(createCamera({}), 0, Infinity), such as when an integration computes a rotation from a zero normalization denominator. The pitch clamps to MAX_PITCH and passes the finite check, so the camera jumps from level to nearly vertical. The function promises to leave the camera in place for a non-finite turn, and already does so for a non-finite yaw delta.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: pitch clamping hides non-finite input from the guard
- confidence: sure

## An aim target with oblique up projects flat points off its own ground plane
- where: packages/kernel3d/src/aim.ts:134 (aimSpace3d), packages/kernel3d/src/aim.ts:141 (aimSpace3d)
- scenario: Configure up as (0, 1, 1) and project the flat aim point (0, 2). The target converts it to world (0, 0, 2), which has nonzero height along up. Unprojecting the resulting pixel intersects the oblique plane y + z = 0 and generally returns a different aim point. Flat outlines and pan drags disagree about the ground.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/ground.ts
- size: design
- cause: dominant-axis conversion is used with a plane based on the full up vector
- confidence: sure

## A collapsed source pane can produce a four-point outline at the camera eye
- where: packages/kernel3d/src/aim.ts:47 (frustumOf), packages/kernel3d/src/aim.ts:112 (aimOf3d)
- scenario: Resize a source pane to zero width while a second, valid 3D pane is viewing its aim. The collapsed pane produces no corner rays, so all four far corners become its eye. If the second pane sees that eye, outlineIn returns four copies of one projected point instead of no outline for the collapsed pane.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: failed corner rays are replaced by ordinary points
- confidence: sure

## Turning trackpad pinch off still binds it through Mod+wheel on Windows and Linux
- where: packages/kernel3d/src/cameraRig.ts:47 (createCameraRigActions), packages/kernel3d/src/cameraBindings.ts:7 (DOLLY_MOD_WHEEL)
- scenario: Set wheel to 'mod' and trackpadPinch to false. On a platform where Mod means Ctrl, a browser trackpad pinch delivered as a Ctrl+wheel event still matches the Mod+wheel dolly binding. It zooms the camera instead of reaching the underlying handler as the off option promises.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: physical modifier wheel and synthetic pinch share the same binding signature
- confidence: sure

## Camera frame loses its orientation before rebasing far from the origin
- where: packages/kernel3d/src/camera.ts:114 (cameraBasis), packages/kernel3d/src/camera.ts:163 (cameraFrame)
- scenario: Build a camera at yaw and pitch 0, distance 0.5, and target (0, 0, 1e16), and request a cameraFrame relative to that target. A flat mark at the target can be represented accurately in target-relative coordinates, but adding 0.5 to the absolute target rounds the eye onto the target. Subtracting the origin afterward gives lookAt coincident eye and target and the frame is singular.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: absolute eye rounding precedes construction of the relative view matrix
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
