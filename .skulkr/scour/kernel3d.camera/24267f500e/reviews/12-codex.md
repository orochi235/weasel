## Axis handle layer hit-tests world points against screen-space arrows
- where: packages/kernel3d/src/axisMove/layer.ts:34 (axisHandlesLayer)
- scenario: Add the documented layer to a SceneCanvas whose underlying 2D view is panned or scaled. Draw emits arrows in screen coordinates, but SceneCanvas sends world coordinates through hitTestExtras and the layer forwards those unchanged. A press on the visible arrow misses and a different point can claim it.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: mismatched draw and hit coordinate spaces
- confidence: sure

## An axis handle disappears before its visible center reaches the near plane
- where: packages/kernel3d/src/axisMove/handles.ts:90 (axisHandles)
- scenario: Move a camera close to the selected box, with the center just beyond the near plane and a positive axis pointing partly toward the eye and partly sideways. The finite-difference sample along that axis crosses the near plane and rejects the arrow even though the center is visible and the projected axis has ample screen travel. The screen-space arrow should use the projected direction at its visible base.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: projection derivative sample subject to near clipping
- confidence: sure

## Absolute and eye-relative camera matrices can face in different directions
- where: packages/kernel3d/src/camera.ts:144 (viewOf)
- scenario: Reuse the far-from-origin camera from camera.test.ts with target (1e15, 0, 1e15), distance 0.5 and yaw π/6. The eye-relative frame reads the intended offset (0.25, 0, about 0.433), but cameraView and cameraViewProjection reconstruct the target with absolute coordinates. lookAt then subtracts those coordinates again and uses a back vector proportional to (0.25, 0, 0.375). Rendering with the eye-relative frame and reading orientation with the absolute matrix disagree by several degrees.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: reconstructing a direction by subtracting rounded absolute positions
- confidence: sure

## Dolly bindings accept both gesture payloads and silently discard the wheel delta
- where: packages/kernel3d/src/actionParamSchema.ts:8 (DollyParams)
- scenario: A typed custom wheel binding supplies deltaY: -120 and spreads a shared zoom payload with scale: 1. The action takes the scale branch and passes without updating the camera. The type should reject simultaneous wheel and pinch inputs so a binding author can catch the conflicting payload.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/tools.ts
- size: design
- cause: independent optional fields for mutually exclusive inputs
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
