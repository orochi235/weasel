## A right-angle rotation can prevent a collapsed axis from growing
- where: packages/kernel3d/src/pose3.ts:113 (withAabb)
- scenario: Rotate a unit primitive a quarter turn about Z and set its local X scale to zero. Its collapsed world Y extent contains a tiny contribution from local Y due to rounding in the rotation matrix. At the origin, ask withAabb for a box with the same X and Z sizes and a world Y size of 1. The residual Y extent is treated as a nonzero starting size, so the code calculates a huge ratio and leaves local X at zero. The rotated solid should regain its Y extent via local X, as the same resize does for an unrotated collapsed axis.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/pose3.ts
- size: function
- cause: Exact zero test on a rotated extent
- confidence: sure

## Translating a perspective screen box overshoots the requested rectangle
- where: packages/kernel3d/src/screenPose.ts:111 (remappedPose)
- scenario: View a centered cube straight on at depth 10, with its nearest face at depth 8. Pass its projected rectangle as src and shift dst 40 CSS pixels right without resizing. Casting at the center depth moves the pose by 40 pixels' worth of world units at depth 10, but for this small move both horizontal edges of the projected box are still set by the near face at depth 8. The resulting screen box moves 50 pixels instead of the requested 40.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/deps.ts, packages/kernel3d/src/screenPose.ts
- size: function
- cause: The projected box center is treated as a point at the world box center's depth
- confidence: sure

## Tall geometry can make level dragging stop before the gesture starts
- where: packages/kernel3d/src/screenPose.ts:69 (draggedOnLevel)
- scenario: With a level camera at (0, 1, 10), drag a visible model whose origin is at ground level and whose local bounds run from y=0 to y=6 with symmetric depth about z=0. The middle of its projected rectangle is above the horizon, so the ray used for before points up and never meets y=0 in front of the camera. Even a horizontal drag returns the original pose. The ray through the model's visible origin can move it along the level plane.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/screenPose.ts
- size: function
- cause: Drag origin assumes the screen box center can see the pose's level plane
- confidence: sure

## A settled snap index can serve boxes from a replaced scene
- where: packages/kernel3d/src/snap/boxIndex.ts:51 (current)
- scenario: Keep a World3d and its snap source, query twice to settle the index, then assign world.scene to a different scene at the same version, such as switching between two documents with the same edit count. With the same bounds function the key still hits, so the new document can snap to the old document's boxes.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/boxIndex.ts
- size: line
- cause: Cache key omits scene identity
- confidence: sure

## Reusing a mutable exclusion array keeps its old snap exclusions
- where: packages/kernel3d/src/snap/boxIndex.ts:62 (excludedOf)
- scenario: A host reuses its string array of excluded IDs when it starts a new snap gesture, replacing A with B while the scene version stays fixed. The new gesture receives the same array reference, so snapBoxes still excludes A and its descendants and offers B as a target for its own move.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/boxIndex.ts
- size: function
- cause: Exclusion cache tracks array identity without tracking its contents
- confidence: sure

## Resizing an off-origin primitive changes the pose's camera depth
- where: packages/kernel3d/src/screenPose.ts:120 (remappedPose)
- scenario: Use a custom primitive whose world box center is two world units deeper than its pose, and double both screen extents. The before/after cast delta lies in the camera-facing plane, but the drift correction subtracts two units along the viewing direction from the pose. The kernel README promises that remapBounds keeps the supplied pose's depth.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/screenPose.ts
- size: design
- cause: Full 3D center compensation conflicts with the fixed pose depth
- confidence: sure

## Geometry beyond the far clip plane can win a snap with no visible guide
- where: packages/kernel3d/src/snap/reach3d.ts:82 (coneAt)
- scenario: With no LOD filter and a camera far plane at depth 10, drag a ground-plane probe at depth 9.9 close to the projected position of a target box center at depth 10.1. The reach envelope can include the center, the box source can offer its point locus, and the session uses projectThrough, which still scores that landing. The guide projector drops the winning mark at the far plane, and the probe can jump to geometry the camera never drew.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/reach3d.ts, packages/kernel3d/src/snap/session3d.ts
- size: design
- cause: Snap reach and scoring omit the far clip plane used to draw guides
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
packages/kernel3d/src/snap/reach.fixture.ts
packages/kernel3d/src/snap/reach3d.ts

<!-- done: 7 findings, files read: 11 -->
