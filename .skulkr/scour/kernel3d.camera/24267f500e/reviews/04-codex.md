## A visible depth-axis handle can move the selection sideways
- where: packages/kernel3d/src/axisMove/handles.ts:82 (axisHandles)
- scenario: Use the default level camera and select a cube at x=4, y=0, z=0. Its +z endpoint projects farther right than its center, so the z handle is visible. The snap session rejects that axis because it is exactly parallel to the camera's forward vector. Dragging the handle can then fall back to ordinary level movement and change x instead of moving exclusively along z.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/session3d.ts, packages/kernel3d/src/axisMove/action.ts
- size: design
- cause: screen-space visibility and the drag plane disagree on whether the axis can be dragged
- confidence: sure

## Axis arrowheads lose the advertised hit tolerance along their edges
- where: packages/kernel3d/src/axisMove/handles.ts:116 (axisHandleAt)
- scenario: For a horizontal arrow with a 14 px head, press 2 px past one of the head's base corners, perpendicular to the shaft. The press is 2 px from the rendered head but 7.6 px from the centerline, so the default 6 px tolerance misses.
- evidence: read
- severity: low
- fix:
- size: function
- cause: exterior distance measured only to the arrow centerline
- confidence: sure

## Aim construction discards the viewport's up axis
- where: packages/kernel3d/src/aim.ts:102 (aimOf3d), packages/kernel3d/src/aim.ts:132 (aimSpace3d)
- scenario: Render a viewport with up=(0,0,1) and pass the same viewport to the aim helpers without a second copy of up in options. The aim frustum and projection use +y while the rendered camera uses +z. With the default camera, their eyes lie along +z and -y respectively.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: default options overwrite the viewport's orientation
- confidence: sure

## A multi-selection can move opposite the direction of its axis arrow
- where: packages/kernel3d/src/axisMove/handles.ts:74 (axisHandles), packages/kernel3d/src/axisMove/action.ts:95 (createAxisMove)
- scenario: In a 1200 × 600 pane, select equal cubes at x=-4 and x=10, both at y=z=0, with the first cube as the move lead. At yaw 0.1 and distance 10, the eye's x lies between the lead and the selection center. The +z arrow projects right at the displayed selection center, while +z projects left at the lead. A rightward drag on the arrow therefore moves the selection toward -z.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/session3d.ts
- size: function
- cause: the ray uses the lead's center while the handle uses the selection's center
- confidence: sure

## Transform Again drops the axis constraint from a committed drag
- where: packages/kernel3d/src/axisMove/action.ts:96 (createAxisMove)
- scenario: In a +y-up world, drag a cube upward on the y handle with a downward-tilted camera, then invoke Transform Again in a host that registers it. The delegated move records only screen dx/dy. Replay calls translate without the axis landing and moves on the cube's level, leaving y unchanged.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/action.ts, packages/core/src/interactions/actions/transform-again/memory.ts, packages/editing/src/actions/transformAgain/transformSelection.ts
- size: design
- cause: replay stores the projected delta and discards the world displacement
- confidence: sure

## A tilted up vector makes aim projection and ground picking disagree
- where: packages/kernel3d/src/aim.ts:134 (aimSpace3d), packages/kernel3d/src/aim.ts:104 (aimOf3d)
- scenario: Set up=(0,1,1). Unproject a pixel whose ray meets the ground at (0,1,-1). That ground hit becomes aim point (0,-1,0), but projecting it interprets it as world point (0,0,-1), so it no longer lands at the original pixel. The same axis selection misrepresents the ground coordinates used by a frustum footprint.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/ground.ts
- size: design
- cause: ground ray uses the full normal while aim point conversion uses a cardinal axis
- confidence: sure

## A WebKit pinch in an offset pane dollies about the wrong point
- where: packages/kernel3d/src/cameraDep.ts:20 (Camera3dDep.origin), packages/kernel3d/src/cameraBindings.ts:12 (DOLLY_PINCH)
- scenario: Put a 400 px wide pane at canvas x=300 and pinch at the pane center in Safari. Routing passes clientX=200 in view-local coordinates. The shared dolly action subtracts the dep's canvas origin and uses x=-100, so the target slides instead of dollying straight toward its current center.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/tools.ts, packages/kernel3d/src/actionParamSchema.ts
- size: function
- cause: shared wheel and pinch binding path subtracts the canvas origin for both coordinate spaces
- confidence: sure

## Disabling trackpad pinch still captures it in modifier-wheel mode
- where: packages/kernel3d/src/cameraRig.ts:47 (createCameraRigActions)
- scenario: Set wheel='mod' and trackpadPinch=false on Windows or Linux. A Chromium trackpad pinch arrives as a Ctrl wheel event and matches the remaining mod-wheel binding, so the camera dollies despite the disabled trackpad gesture.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/cameraBindings.ts
- size: design
- cause: the two options share indistinguishable wheel events off macOS
- confidence: sure

## An infinite pitch delta moves the camera to a pole limit
- where: packages/kernel3d/src/camera.ts:220 (orbitBy)
- scenario: Call orbitBy on the default level camera with deltaYaw=0 and deltaPitch=Infinity. Clamping converts Infinity to MAX_PITCH before the finite check, so the camera rotates almost vertical instead of leaving its orientation as it was.
- evidence: read
- severity: low
- fix:
- size: line
- cause: clamping masks a non-finite turn before validation
- confidence: sure

## Dolly loses its pointer anchor when it also clamps pitch
- where: packages/kernel3d/src/camera.ts:262 (dollyToward)
- scenario: Start at pitch 0.5 and distance 10, then dolly by a factor of 0.5 at the horizontal midpoint and one quarter of the way down the pane, with maxPitch=0.2. The pitch change rotates the view after the anchor correction is computed in the old basis, so the world point previously under the pointer no longer projects there.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pointer correction accounts for changing distance only
- confidence: sure

## A pane's axis handle can start a drag through the root camera
- where: packages/kernel3d/src/axisMove/action.ts:95 (createAxisMove)
- scenario: Use a right-hand view with its own orbit angle, pass viewId='right' to createAxisMove, and inherit the surface's createSnap3dDep(world). The arrow is hit using the right-hand camera, but alongAxis accepts a world landing from the inherited dep, which casts through the root camera. With opposite camera yaws the same drag can move in the opposite direction along the axis.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/deps.ts, packages/kernel3d/src/snap/session3d.ts
- size: design
- cause: the view override reaches only handle picking and the fallback session
- confidence: sure

## A nearly downward up vector can reverse the camera's yaw-zero direction
- where: packages/kernel3d/src/camera.ts:76 (orbitFrame)
- scenario: With up=(0,-1,0.0000001) and yaw=pitch=0, the shortest turn from +y is about +x and places the eye approximately along -z. With up=(0,-1,0.00001) the shortest turn still places it along -z, but approaching -y along the other plane, up=(0.0000001,-1,0), the shortest turn is about -z and leaves the eye along +z. The near-antipodal fallback uses -z for both, flipping the latter camera compared with up=(0.00001,-1,0).
- evidence: read
- severity: low
- fix:
- size: function
- cause: a fixed antipodal frame replaces the defined shortest turn over a neighborhood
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

<!-- done: 12 findings, files read: 8 -->
