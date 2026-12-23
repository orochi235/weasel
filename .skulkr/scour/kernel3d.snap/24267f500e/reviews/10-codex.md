## Perspective bounds conversion makes a centered box larger than the requested rectangle
- where: packages/kernel3d/src/screenPose.ts:202 (poseFromBounds)
- scenario: With the default camera looking down −z from z=10, convert a centered screen square spanning 4 world units at the template's depth. The result is a cube of side 4 centered at z=0. Its front face is at z=2, so projecting the result yields a square 10/8 times as wide and tall as requested. Even an axis-aligned, centered view fails the bounds round trip because the extents are fitted in the center plane while projection measures the nearer corners.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/screenPose.ts
- size: design
- cause: view-plane extents omit perspective depth of the box
- confidence: sure

## Translating a screen rectangle moves the projected box farther than requested
- where: packages/kernel3d/src/screenPose.ts:100 (remappedPose)
- scenario: With the default camera and an origin-centered unit cube in an 800×600 pane, use its projected bounds as src and move dst 20 pixels right without resizing. Both horizontal outline extrema still come from the front face at z=0.5. The function converts the 20 pixels to a world displacement at z=0, so those extrema move about 21.05 pixels. The screen box anchor should move the requested 20 pixels.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/screenPose.ts
- size: function
- cause: screen anchor displacement is cast at the world center's depth regardless of which corners define the outline
- confidence: sure

## A same-version scene replacement leaves snap targets from the old scene
- where: packages/kernel3d/src/snap/boxIndex.ts:51 (current)
- scenario: Retain a World3d and its box snap source while switching documents by assigning world.scene to a second scene with the same version. Give the two documents one box each at different positions. After the source has built its index in the first document, querying it in the second still reads the first document's boxes, so the old box remains a target and the new box is missing until the version changes. Exclusion lookup already notices the scene replacement.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/boxIndex.ts
- size: line
- cause: cache key omits scene identity
- confidence: sure

## A quarter-turned flat box cannot regain thickness through withAabb
- where: packages/kernel3d/src/pose3.ts:113 (withAabb)
- scenario: Construct a unit primitive at the origin with scale (0, 1, 1) and a quarter-turn around z from quatFromAxisAngle. Request the unit cube's world bounds. The rotated local y direction leaves a tiny nonzero world y extent due to the quarter-turn's cosine residue. Since the existing y extent is not exactly zero, the growth path never restores local x scale. The output remains flat and misses the requested world y extent, even though keeping the rotation and restoring local x scale to 1 would fit.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/pose3.ts
- size: function
- cause: regrowth requires an exactly zero world extent
- confidence: sure

## Level drag freezes when the visible geometry is above the origin's horizon
- where: packages/kernel3d/src/screenPose.ts:66 (draggedOnLevel)
- scenario: With a level camera at y=0, drag a node whose pose is at y=-1 and whose custom bounds place its geometry entirely above y=0, such as a model whose origin is below its mesh. The projected bounds center lies above the horizon, so its ray points away from the level plane through the pose. The function returns the original pose before considering any delta. Horizontal motion at the original level and depth is possible and would visibly move the mesh.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/screenPose.ts
- size: function
- cause: drag starts from the geometry's screen center but casts at the separate pose origin's level
- confidence: sure

## The world landing drops the fixed offset of an angle constraint
- where: packages/kernel3d/src/snap/landing.ts:61 (landingOf)
- scenario: Start a level move with an angle step of π/2 and a supplied snap origin that casts 2 units along +z from the anchor. Hold constrain and drag so the chosen direction is +x. The resolved delta lies on the x-parallel line at z=2, and the reported screen point reflects that offset. Landing restores the starting z because no input direction varies z, so a pose consumer applying the landing moves along the wrong parallel line. The same disagreement occurs with snapping suspended.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/landing.ts, packages/kernel3d/src/snap/session3d.ts
- size: function
- cause: fixed axis of an affine constraint is assumed to have zero displacement
- confidence: sure

## Files read

packages/kernel3d/src/pose3.ts
packages/kernel3d/src/project.ts
packages/kernel3d/src/screen.ts
packages/kernel3d/src/screenPose.ts
packages/kernel3d/src/snap/boxIndex.ts
packages/kernel3d/src/snap/landing.ts
packages/kernel3d/src/snap/marks.ts
packages/kernel3d/src/snap/plane.ts
packages/kernel3d/src/snap/probes3d.ts
packages/kernel3d/src/snap/reach.fixture.ts
packages/kernel3d/src/snap/reach3d.ts

<!-- done: 6 findings, files read: 11 -->
