## Axis handles miss their painted positions under a transformed canvas view
- where: packages/kernel3d/src/axisMove/layer.ts:35 (axisHandlesLayer)
- scenario: Mount the documented layer on a SceneCanvas with a nonidentity view, such as a zoom of 2. A shaft painted at screen x=200 is hit-tested with world x=100 because the canvas supplies world coordinates even to screen-space layers. The shaft can miss and empty screen space can claim a drag. Hit testing should map the provided coordinates back to screen space.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/axisMove/layer.ts
- size: line
- cause: world coordinates passed directly to a screen-space hit test
- confidence: sure

## An axis handle can disappear as its center approaches the near plane
- where: packages/kernel3d/src/axisMove/handles.ts:90 (axisHandles)
- scenario: With an oblique camera, move a selected box toward the camera until its center is just inside the near plane. A positive axis with both a sideward component and a component toward the eye can still have a clearly usable screen direction, but the finite sample crosses the near plane and suppresses the entire screen-space arrow. The handle should remain available while the center projects and its screen direction is usable.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/axisMove/handles.ts
- size: function
- cause: near-clipped sample used to estimate a screen tangent
- confidence: sure

## Axis movement bypasses the selection transform capability
- where: packages/kernel3d/src/axisMove/action.ts:95 (createAxisMove)
- scenario: Keep a box selected and enter a mode whose allowed capabilities omit `selection.transform`. The ordinary move action is gated off. The ambient axis binding remains available and calls the ordinary move invoker directly, so dragging a handle can still change the box's pose. Axis movement should obey the same transform capability.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/axisMove/action.ts
- size: line
- cause: wrapper drops the delegated action's eligibility
- confidence: sure

## A zero world-up vector erases the 3D view's ground footprint and pan target
- where: packages/kernel3d/src/aim.ts:105 (aimOf3d), packages/kernel3d/src/aim.ts:136 (aimSpace3d)
- scenario: Pass `up: { x: 0, y: 0, z: 0 }` with a downward-looking camera, using the zero-up world configuration exercised by the 3D snap tests. The camera treats it as +y, but footprint classifies every frustum vertex as height zero and discards every edge. The target space also casts with the zero plane normal and always fails to unproject. Both should use the same +y fallback as the camera.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/aim.ts
- size: line
- cause: raw up vector used for ground intersection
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
