## Screen-space axis arrows are hit-tested in world coordinates
- where: packages/kernel3d/src/axisMove/layer.ts:34 (axisHandlesLayer)
- scenario: Install the layer on a SceneCanvas with a pane-local 3D viewport and a canvas view at scale 2. A handle drawn at pixel (160, 100) receives the corresponding world point (80, 50) through hitTestExtras. Pressing the visible arrow misses unless the world point happens to overlap another handle. The layer needs to test the same screen position it paints.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: screen-space draw paired with world-space hit
- confidence: sure

## A visible axis handle disappears just inside the near plane
- where: packages/kernel3d/src/axisMove/handles.ts:90 (axisHandles)
- scenario: Use a default-FOV, level camera with near 1 and a selection centered half a world unit to the right at depth 1.00002 in an 800px-tall pane. Its +z axis points partly toward the eye and has a visible screen direction. The default sample step is about 0.000041 world units toward the eye, placing the sample behind the near plane. The arrow vanishes even though its base is visible and its screen direction can be measured from the opposite side.
- evidence: read
- severity: low
- fix:
- size: function
- cause: forward difference crosses near plane
- confidence: sure

## A rejected host snap still publishes snap guides during an axis drag
- where: packages/kernel3d/src/axisMove/action.ts:157 (alongAxis)
- scenario: Install the axis move on a canvas with the regular 2D snap dep and its snap readout layer. Drag an axis handle across a 2D snap target. The host session's at call publishes its marks and held state, then alongAxis rejects the result because it has no 3D landing. The fallback moves the object independently and clears only its private store, leaving the screen showing a snap that did not move the object.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/snapDep.ts, packages/kernel3d/src/deps.ts
- size: design
- cause: landing capability tested after publishing host outcome
- confidence: sure

## Panning between 3D aim spaces with different up axes translates along the wrong world axis
- where: packages/kernel3d/src/aim.ts:125 (aimOf3d.pannedIn)
- scenario: Pair a +y-up source viewport with a +z-up overview and drag between ground points that differ by one world unit along +y. The overview unprojects the change as aim y, but pannedIn decodes it in the source's basis, where aim y means world +z. The source translates vertically in the overview instead of following the ground drag. The same basis mismatch affects outlineIn when the source encodes its far corners and the overview decodes them.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/viewports/aim.ts
- size: design
- cause: shared aim points carry no 3D coordinate basis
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
