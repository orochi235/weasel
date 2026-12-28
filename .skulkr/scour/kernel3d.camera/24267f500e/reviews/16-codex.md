## Axis hit testing treats the ends of butt-capped shafts as painted
- where: packages/kernel3d/src/axisMove/handles.ts:127 (paintedAt)
- scenario: At the tip of a topmost horizontal arrow, press 0.5 px past its endpoint on the shaft centerline where another arrow is painted. The top arrow's head and butt-capped shaft both stop at the tip, but the segment-distance test considers the point painted by that arrow and selects it ahead of the arrow actually under the pointer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: round-cap distance test on a butt-capped stroke
- confidence: sure

## The documented infinite dolly factor cannot reach the far distance limit
- where: packages/kernel3d/src/camera.ts:268 (dollyBy)
- scenario: A host uses the infinite factor explicitly supported by the kernel3d second property pass in docs/unruled.md to dolly a default camera to its maximum distance. The multiplication produces Infinity and the finite check returns the original distance of 10 before the clamp can reach 500. dollyToward inherits the same distance result.
- evidence: read
- severity: low
- fix:
- size: function
- cause: finite check precedes the clamp for an explicitly supported infinite factor
- confidence: sure

## Axis drags can be measured at a different depth from the handle
- where: packages/kernel3d/src/axisMove/handles.ts:74 (axisHandles)
- scenario: Select a 3D node whose pose derives from a source with a fixed offset of 5 units away from the camera. With the default camera and the source at z = 0, the X handle is drawn at the selected node's depth of 15. The move expands the selected node to its source via moveSources, so beginDragSnap and the 3D snap session calculate the X displacement at the source's depth of 10. A 30 px horizontal drag shifts the visible handle by 20 px instead of 30 px.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/axisMove/action.ts, packages/kernel3d/src/snap/session3d.ts
- size: design
- cause: the displayed selection and the move's writable sources independently determine the drag center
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
