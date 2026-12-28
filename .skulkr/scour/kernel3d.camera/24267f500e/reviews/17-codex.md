## Axis handles use a different drag center for derived selections
- where: packages/kernel3d/src/axisMove/handles.ts:74 (axisHandles)
- scenario: Select a 3D mark whose pose derives from a source mark, with the derived mark offset toward the camera from the source. The arrow starts at the derived mark's projected center. Editing's `beginMove` replaces the selection with its pose sources before calling the 3D snap session, so the snap session casts the drag at the source mark's center and depth. Dragging an X arrow by 20 px therefore moves the visible arrow by a different number of pixels. If the source lies directly down the line of sight of the chosen axis, the arrow can be visible while the session cannot cast the drag at all.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/axisMove/action.ts, packages/kernel3d/src/snap/session3d.ts
- size: design
- cause: handle layout and drag casting use different subjects
- confidence: sure

## An arrow can win the painted-hit test beyond the end of its stroke
- where: packages/kernel3d/src/axisMove/handles.ts:127 (paintedAt)
- scenario: With a level camera, two axis arrows can share a screen line and draw to different lengths. Within one pixel past the shorter, later-drawn arrow's tip, the earlier arrow's shaft can still be painted. The segment-distance test treats the later arrow's stroke as round-capped, so it claims that press ahead of the painted shaft. The layer draws a butt-capped stroke, which ends at the tip.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/axisMove/layer.ts
- size: function
- cause: hit testing and rendering use different stroke caps
- confidence: sure

## A layout drop can move a selection off its gizmo axis
- where: packages/kernel3d/src/axisMove/action.ts:114 (createAxisMove)
- scenario: On a 3D host with a layout dep, drag a selected mark on its X handle and release over a layout group that accepts it into a slot at a different Y. The axis snap constrains the proposed translation, but the delegated move installs the normal layout drop behavior. Its commit reparents the mark and applies the slot pose, including the Y change. The gizmo promises a translation along X.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/session.ts
- size: design
- cause: delegated layout commits bypass the axis constraint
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
<!-- done: 3 findings, files read: 9 -->
