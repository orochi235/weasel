## Axis handles are hit in world coordinates even though they are drawn in screen coordinates
- where: packages/kernel3d/src/axisMove/layer.ts:36 (axisHandlesLayer)
- scenario: Mount the axis layer on a SceneCanvas whose 2D view has a pan or zoom, and press a visible arrow tip. The canvas converts the press to world coordinates before calling the layer's hit test. The layer compares that world point directly with the arrow's screen coordinates. The visible tip can miss, and pressing elsewhere can claim the arrow. Convert the point back through the frame's view for the hit test.
- evidence: read
- severity: medium
- size: line
- cause: screen layer ignores the hit-test view
- confidence: sure

## A higher axis can take a press on a lower arrow without painting that pixel
- where: packages/kernel3d/src/axisMove/handles.ts:128 (paintedAt)
- scenario: At the shared base of two arrows, press less than one pixel from the base along the earlier-drawn arrow and just behind the later-drawn shaft's start. This is possible when the projected shafts meet at an obtuse angle. The later shaft's butt cap leaves that point clear, but pointSegmentDistance treats the shaft as having round caps and returns it as the topmost painted handle. The press should take the earlier arrow under it.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/axisMove/layer.ts
- size: function
- cause: shaft hit shape differs from its painted stroke
- confidence: sure

## An axis drag can be measured at a different depth from the handle it grabbed
- where: packages/kernel3d/src/axisMove/action.ts:120 (createAxisMove)
- scenario: Select a node with a derived pose that draws closer to the camera than the nodes named by its `dependsOn`. The handle is laid out around the selected node, but `beginMove` resolves the selection through `moveSources` before passing ids to the snap session. For a level camera at z = 10 looking down −z, a proxy at z = 0 driven by a source at z = −10 puts the X arrow at depth 10 and casts its drag at depth 20. A 20 px horizontal drag produces 40 px of horizontal translation at the handle's original depth. Use the same drag reference for the handle and cast while still moving the writable sources.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/axisMove/handles.ts, packages/kernel3d/src/snap/session3d.ts
- size: design
- cause: handle geometry and snap plane resolve different subject ids
- confidence: sure

## Infinite dolly factors leave the camera short of its distance limit
- where: packages/kernel3d/src/camera.ts:268 (dollyBy)
- scenario: Use the infinite-factor dolly covered by the camera ruling in `docs/unruled.md` with the default camera and limits. `dollyBy(camera, Infinity)` multiplies the distance to Infinity and returns the starting distance of 10 before applying the clamp. The ruled result is the maximum distance of 500. `dollyToward` inherits the same no-op.
- evidence: read
- severity: low
- size: line
- cause: pre-clamp finite check also rejects the explicit limit request
- confidence: sure

## A 3D aim's far rectangle slips under the pointer when dragged from another 3D view
- where: packages/kernel3d/src/aim.ts:123 (aimOf3d)
- scenario: In a top-down 3D overview with its eye 30 units above the ground, drag a point on a second top-down camera's aim. Give that camera an eye 10 units above the ground and a far distance of 20. Its marker lies 10 units below ground, at overview depth 40. The drag unprojects at ground depth 30, so the marker moves 30 px for a 40 px horizontal drag. The grabbed point should follow the pointer at the depth of the drawn aim.
- evidence: read
- severity: medium
- size: design
- cause: marker projection and drag unprojection use different planes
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
