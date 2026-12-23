## Axis handles can draw around a different set of nodes than the drag moves
- where: packages/kernel3d/src/axisMove/action.ts:111 (createAxisMove)
- scenario: A host supplies the canvas selection as documented, with one selected movable box and one selected box excluded by the move operand policy. The arrows are centered on both boxes, but the delegated move starts its snap session with only the movable box. If those boxes have different depths, a side-on drag uses the movable box's depth for its world delta, so the gizmo and the pointer travel by different amounts.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/axisMove/handles.ts
- size: design
- cause: handle layout and move initiation resolve different subjects
- confidence: sure

## The axis layer hit-tests world coordinates against screen-space arrows
- where: packages/kernel3d/src/axisMove/layer.ts:34 (axisHandlesLayer)
- scenario: Install the layer on a SceneCanvas whose 2D view has scale 2 and zero translation. An arrow painted at screen x=100 is tested with world x=50 when pressed there. The layer compares 50 directly to its screen geometry, so a visible arrow can miss and a press away from it can claim the drag. SceneCanvas and CanvasView both pass world points to extra-layer hit tests.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: layer hit test ignores its supplied view transform
- confidence: sure

## Short panes can show the tip of an axis beyond its vanishing point
- where: packages/kernel3d/src/axisMove/handles.ts:87 (axisHandles)
- scenario: In a 200×50 pane with the default field of view and yaw π, select a box centered at (3, 0, 0) and show its positive z handle. It points away from the eye and its screen projection can move at most about 18 px toward the pane center. The extrapolated arrow draws about 24 px and can be pressed beyond that limit. Dragging toward that tip from the base reaches rays that miss the movement plane in the forward direction, leaving the drag at its last landing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: local projection derivative extrapolated beyond the visible axis
- confidence: sure

## A 3D aim target projects and picks points beyond its far clip plane
- where: packages/kernel3d/src/aim.ts:144 (aimSpace3d)
- scenario: Use a level camera with its target and eye one unit above the ground and a far distance of 10. A ray just below the horizon intersects the ground at forward depth 20. The aim space returns that invisible ground point from unproject and gives frame coordinates back from project, so another view's outline can be drawn there and panned using ground this pane never shows. The aim-space contract calls for null when the point does not draw or there is no world point under the pixel.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: aim space uses near-only projection and an unbounded ground cast
- confidence: sure

## Files read

packages/kernel3d/src/actionParamSchema.ts
packages/kernel3d/src/aim.ts
packages/kernel3d/src/axisMove/action.ts
packages/kernel3d/src/axisMove/handles.ts
packages/kernel3d/src/axisMove/layer.ts
packages/kernel3d/src/camera.ts
packages/kernel3d/src/cameraBindings.ts
packages/kernel3d/src/cameraDep.ts
packages/kernel3d/src/cameraRig.ts

<!-- done: 4 findings, files read: 9 -->
