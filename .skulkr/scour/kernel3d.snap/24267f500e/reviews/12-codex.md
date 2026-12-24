## A collapsed axis cannot regrow after a quarter turn
- where: packages/kernel3d/src/pose3.ts:113 (withAabb)
- scenario: Give a unit cube scale (0,1,1) and rotate it 90° around Z using the quaternion from the usual sine and cosine of the half angle. At the origin its world Y extent is tiny but nonzero from the residual cosine. Ask for a world box with Y extent 1 and unchanged X and Z extents. The Y growth path is skipped and the zero local X scale stays zero. The documented right-angle resize should restore local X to 1.
- evidence: read
- severity: medium
- size: function
- cause: exact zero test on a rotated extent
- confidence: sure

## Reverse bounds oversize a box under perspective
- where: packages/kernel3d/src/screenPose.ts:221 (poseFromBounds)
- scenario: Look straight down the Z axis with a perspective camera and request a centered square whose unprojected width at the template depth is 2. The result is a 2-unit cube centered at that depth. At depth 5 its near face is at depth 4, so its projected outline is 25% larger than the requested rectangle. A cube at the same center depth with smaller sides can match the request exactly.
- evidence: read
- severity: medium
- size: function
- cause: fitting view-plane extents without perspective foreshortening
- confidence: sure

## Remapping a cube to twice its screen size can make it 2.67 times as large
- where: packages/kernel3d/src/screenPose.ts:118 (remappedPose)
- scenario: With a head-on perspective camera and a centered cube of side 2 at depth 5, remap its screen rectangle to twice its width and height about its center. The function doubles the cube's scale at the same center depth, bringing its near face from depth 4 to depth 3. The resulting screen outline is 8/3 times the original on both axes, even though a uniform resize can meet both requested extents at the original center depth.
- evidence: read
- severity: medium
- size: function
- cause: screen scale ratio applied directly to a solid's world scale
- confidence: sure

## A visible offset primitive can refuse every level drag
- where: packages/kernel3d/src/screenPose.ts:69 (draggedOnLevel)
- scenario: Use the specialized pose descriptor for a primitive with a local box from (-0.5,2,-0.5) to (0.5,3,0.5) and a pose at the origin. Put a level camera at (0,1,10) looking toward (0,1,0). The visible box center is above the horizon, so the anchor ray goes up and cannot hit the node's level plane at Y=0. Even a small horizontal drag returns the original pose. The pose itself projects below the horizon and supplies a usable level-plane anchor without changing the drag height.
- evidence: read
- severity: medium
- size: function
- cause: projected bounds center used as the only level-plane anchor
- confidence: sure

## Replacing a world's scene can leave snapping aimed at the old scene
- where: packages/kernel3d/src/snap/boxIndex.ts:50 (current)
- scenario: Warm the snap box index, then replace world.scene with a fresh scene at the same version containing a box in a different position. Keep the bounds function, as the pick index's scene-replacement test does. The snap cache key still matches, so probes are offered the previous scene's box and miss the replacement until its version changes.
- evidence: read
- severity: medium
- size: line
- cause: scene identity missing from the settled cache key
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

<!-- done: 5 findings, files read: 11 -->
