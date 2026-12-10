## withAabb scales a rotated pose's local axes by the ratios of the world axes, so a quarter-turned node stretches along the wrong axis
- where: packages/kernel3d/src/pose3.ts:66 (withAabb)
- scenario: pose rotated 90° about z (local x lies along world y), UNIT_CUBE, scale (1,1,1). Call withAabb with a box twice as wide in world x and unchanged in y. k = {x: 2, y: 1, z: 1}, so scale.x becomes 2. Local x points along world y, so the world box comes out 1 wide in x and 2 tall in y, the transpose of what was asked. The doc says a rotated pose is only approximated, but a quarter turn should be exact, and here the result does not even approximate the request. The fix: map the world-axis ratios through the rotation (|R| applied to k, or solve for the local scale whose rotated extents match) before multiplying into pose.scale.
- evidence: read
- severity: medium
- size: function
- cause: world-axis ratios applied to local-axis scale
- confidence: sure

## poseFromBounds inflates the box whenever the camera is not looking along a world axis, so an inserted solid covers more screen than the rect that was dragged
- where: packages/kernel3d/src/screenPose.ts:103 (poseFromBounds)
- scenario: camera tilted 30° down (forward ≈ (0, −0.5, −0.866)), a drag that covers 1×1 world units at the template's depth. The four corners lie on a camera-facing plane and are thickened by ±0.5 along the normal. The world AABB of that tilted slab is 1 × 1.37 × 1.37, and the pose takes that as its scale. getBounds of the result is noticeably larger than the dragged `bounds`, so fromBounds/getBounds do not round-trip. The rotation is identity and the extents come from the AABB of a rotated slab, rather than from the rect's width, height and depth expressed in world axes.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/screenPose.ts
- size: function
- cause: AABB of a camera-tilted slab used as extents
- confidence: likely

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

<!-- done: 2 findings, files read: 9 -->
