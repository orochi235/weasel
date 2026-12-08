## Aim helpers discard the viewport’s configured up axis
- where: packages/kernel3d/src/aim.ts:102 (aimOf3d), packages/kernel3d/src/aim.ts:132 (aimSpace3d)
- scenario: Pass a viewport with up = (0, 0, 1), for example one obtained from a Z-up world, and omit the separate options argument. The frustum, screen projection, and ground unprojection all use Y-up even though the viewport draws with Z-up.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: default options overwrite viewport up
- confidence: sure

## Axis handle hit tolerance excludes the sides of the arrowhead
- where: packages/kernel3d/src/axisMove/handles.ts:116 (axisHandleAt)
- scenario: For a standard horizontal arrow with tip (80, 0) and head base corners (66, ±5.6), press at (66, 8) using the default 6 px tolerance. The point is only 2.4 px from the arrowhead but the hit test returns null because it measures 8 px to the centerline.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: distance outside the head measured only to the centerline
- confidence: sure

## A visible axis handle can move the selection along a different axis
- where: packages/kernel3d/src/axisMove/handles.ts:82 (axisHandles), packages/kernel3d/src/axisMove/action.ts:140 (alongAxis)
- scenario: Use a level default camera at (0, 0, 10), an 800 × 600 pane, and a selected box centered at (0.3, 0, 9), with axes restricted to z. Perspective makes this off-center Z handle about 43 px long, so it is drawn and claims the press. The snap session refuses the axis because camera forward is parallel to Z. With no landing on the first drag frame, move uses the ordinary level-plane translation and a horizontal drag changes X instead of Z.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/session3d.ts
- size: design
- cause: handle visibility and drag-plane eligibility disagree, and a failed cast loses the axis constraint
- confidence: sure

## Multi-selection axis handles drag at the lead object’s depth
- where: packages/kernel3d/src/axisMove/handles.ts:74 (axisHandles), packages/kernel3d/src/axisMove/action.ts:95 (createAxisMove)
- scenario: With the default level camera, select two equal boxes centered at z = 5 and z = -5, with the nearer box first. The X handle is drawn at the union center, z = 0. The axis session interprets the handle’s pixel displacement at the lead box’s z = 5, where world units per pixel are half as large. The common translation moves the selection center half as far across the screen as the drag.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/session3d.ts
- size: function
- cause: the handle uses the selection center while the axis cast uses the lead center
- confidence: sure

## A pane’s documented origin shifts wheel zoom away from the pointer
- where: packages/kernel3d/src/cameraDep.ts:23 (Camera3dDep.origin), packages/kernel3d/src/actionParamSchema.ts:8 (DollyParams)
- scenario: Place a 400 px wide CanvasView 300 px from the canvas’s left edge, supply origin().x = 300 as documented, and wheel over the pane center. Routing already supplies clientX = 200 in view-local coordinates. The action subtracts 300 again and anchors at x = -100, shifting the camera target during a centered zoom. The WebKit trackpad pinch channel supplies view-local coordinates too.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/tools.ts, packages/kernel3d/src/createCameraDep.ts
- size: function
- cause: camera dependency and routing disagree on the immediate event’s coordinate space
- confidence: sure

## Dolly changes pitch and can lose the point under the pointer
- where: packages/kernel3d/src/camera.ts:229 (dollyBy), packages/kernel3d/src/camera.ts:260 (dollyToward)
- scenario: Start with pitch 0.6 and distance 10, then apply a dolly factor of 0.5 with maxPitch 0.3, for example after tightening the orbit limits while leaving the current view intact. Dolly also clamps pitch to 0.3. For an off-center anchor the target shift is calculated with the original screen axes, then combined with the rotated camera. The world point under the pointer moves on screen during a distance-only gesture.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a distance gesture applies the full camera clamp
- confidence: sure

## Infinite pitch input snaps the camera to its pitch limit
- where: packages/kernel3d/src/camera.ts:220 (orbitBy)
- scenario: Call orbitBy(createCamera({}), 0, Infinity). The pitch clamp converts Infinity to MAX_PITCH before the finite guard sees it, so the camera jumps from level to nearly vertical. The operation documents leaving the camera in place when the turn is nonfinite.
- evidence: read
- severity: low
- fix:
- size: line
- cause: validation runs after clamping
- confidence: sure

## A tilted world’s aim projects 2D points off its ground plane
- where: packages/kernel3d/src/aim.ts:134 (aimSpace3d)
- scenario: With up = (0, 1, 1), project the 2D point (0, 1). The component axes choose X and Z and create the world point (0, 0, 1), which has nonzero dot product with up. Unprojecting its screen point intersects the actual tilted ground at a different world point, so 2D overlays and drag anchors disagree.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/ground.ts
- size: design
- cause: coordinate conversion drops a component instead of placing the point in the configured ground plane
- confidence: sure

## Adding a host snap dep can switch an axis drag to the wrong camera
- where: packages/kernel3d/src/axisMove/action.ts:140 (alongAxis)
- scenario: Put axis handles in a detail pane with createAxisMove's viewId set to that pane and provide a surface-wide createSnap3dDep with its default viewId, for example to enable grid snapping. The handle is drawn and hit through the detail camera. As soon as the surface snap dep returns a landing, the axis move uses the surface camera's cast in preference to its own detail-pane cast. If the surface camera is twice as far from the selection, a side-on drag moves twice as far in world units.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/deps.ts, packages/kernel3d/src/snap/session3d.ts
- size: design
- cause: the selected view is passed only to the fallback snap dep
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
