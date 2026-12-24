## Overlapping axis shafts make one axis's shaft drag the other
- where: packages/kernel3d/src/axisMove/handles.ts:126 (axisHandleAt)
- scenario: Select a box centered on the target, set pitch to zero and yaw to −π/4, and leave the default axes enabled. Positive x and positive z both project horizontally right, with nearly equal lengths. Pressing the middle of the shared shaft to drag along x gives both handles a distance of zero, so the last handle takes the press and the object moves in z.
- evidence: read
- severity: medium
- size: design
- cause: coincident projected handles share one hit region
- confidence: sure

## A configured compact gizmo loses even its side-on handles
- where: packages/kernel3d/src/axisMove/handles.ts:94 (axisHandles)
- scenario: Set lengthPx to 10 for a compact gizmo. Even an x axis exactly side-on never draws or hits, because the length is capped at 10 and then tested against a fixed 12 px threshold intended to cull axes pointing toward the camera.
- evidence: read
- severity: low
- size: line
- cause: fixed visibility threshold applied after length cap
- confidence: sure

## The layer compares world-space presses with screen-space arrows
- where: packages/kernel3d/src/axisMove/layer.ts:34 (axisHandlesLayer)
- scenario: Add the layer to a SceneCanvas with a translated or scaled canvas view. An arrow drawn at screen x=180 is hit-tested with the world x supplied by useExtraLayers, which could be 90 at 2× zoom. The press misses the drawn arrow and can claim an arrow over a different location.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/axisMove/action.ts
- size: function
- cause: hit-test coordinates forwarded without the draw-space transform
- confidence: sure

## Axis handles can move an object other than the one they surround
- where: packages/kernel3d/src/axisMove/action.ts:104 (createAxisMove)
- scenario: A custom dispatcher supplies a selection reader containing A to createAxisMove and an operands dep containing B to the action. The handles are drawn around A and handleAt names A, but beginMove reads operands.get() for its ids and moves B. If the operands reader is empty, the handles still claim the press and move nothing.
- evidence: read
- severity: medium
- size: function
- cause: handle layout and move startup use different subject readers
- confidence: sure

## A directionless world up disables aim ground interaction
- where: packages/kernel3d/src/aim.ts:105 (aimOf3d), packages/kernel3d/src/aim.ts:136 (aimSpace3d)
- scenario: Use the zero world up covered by snap/session3d.test.ts and tilt the camera down at the origin. The camera and snapping fall back to +y, but the aim footprint sees zero height at every vertex and drops every crossing. The aim space also passes a zero plane normal to groundHit, so even the center pixel cannot unproject onto the ground.
- evidence: read
- severity: medium
- size: line
- cause: raw world up used for the ground instead of the camera's effective up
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

<!-- done: 5 findings, files read: 9 -->
