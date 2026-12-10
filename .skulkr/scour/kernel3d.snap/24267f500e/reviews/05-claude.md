## withAabb scales a rotated pose's local axes by the ratios of the wrong world axes
- where: packages/kernel3d/src/pose3.ts:66 (withAabb)
- scenario: pose rotated 90° about z, scale (2,1,1): its world box is 1 wide in x and 2 in y. Ask for a box 2 wide in x and 2 in y. `k = (2,1,1)` is applied to the local scale, giving scale (4,1,1), whose world box is 1 in x and 4 in y. The answer should be scale (2,2,1). The doc calls the rotated case an approximation, but a quarter turn maps a box exactly onto a box and the result is still wrong: the per-world-axis ratio is applied to the local axis with the same name, when it should go to the local axis that rotation maps onto that world axis.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/pose3.ts
- size: function
- cause: world-axis ratio applied to same-named local axis
- confidence: sure

## remappedPose scales about the pose's position, so a primitive whose box is off its origin drifts away from the target rect
- where: packages/kernel3d/src/screenPose.ts:69 (remappedPose)
- scenario: a host's `world.bounds` gives a mesh whose local box is not centered on its origin, for example one with its origin at its base (local y 0..2). A resize with k = 2 moves `position` by the screen-center delta and doubles `scale`. Scaling about `position` also shifts the world box center by (k−1)·offset, here +1 in y, and that shift is never subtracted. The resized solid's screen box ends up displaced from `dst`, when its center should land on dst's center. Only the default UNIT_CUBE case, where the box center equals the position, comes out right.
- evidence: read (deps.ts:235 passes the measured box's screen rect as `box`)
- severity: medium
- fix: packages/kernel3d/src/screenPose.ts, packages/kernel3d/src/deps.ts
- size: function
- cause: scale pivot is position, not box center
- confidence: likely

## poseFromBounds turns a rect into the world AABB of a tilted slab, so under an orbited camera the solid comes out far larger than the rect
- where: packages/kernel3d/src/screenPose.ts:103 (poseFromBounds)
- scenario: camera forward ≈ normalize(−1,−1,−1), bounds that cast to 1×1 on the view plane. The 8 extruded points span about 1.69 along each world axis (|r.x| + |u.x| + |f.x| ≈ 0.71 + 0.41 + 0.58), so the pose's scale is about 1.7 on every axis, and the projected `getBounds` of the result is roughly twice the drawn rect. The result should round-trip near `bounds` (fromBounds then getBounds). The function is correct only when the camera looks down a world axis.
- evidence: read
- severity: medium
- size: function
- cause: AABB of view-aligned slab instead of view-sized cube
- confidence: likely

## subjectOf reads committed node data for the subject's box while reading its pose as shown
- where: packages/kernel3d/src/snap/probes3d.ts:33 (subjectOf)
- scenario: `poseOf = worldPoses(scene, 'shown')`, but `boxAt(world, node, …)` gets the raw node, not `nodeAsShown(overrides, node)` as `worldBoxes(world, 'shown')` does (world.ts:93). When an override changes data that `world.bounds` reads (for example a size in data during another in-flight edit), the subject box mixes the shown pose with committed data. The snap probes then sit on a box that is not the one drawn. The "box as shown" question gets two answers.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/snap/probes3d.ts
- size: line
- cause: raw node passed where shown node is used elsewhere
- confidence: likely

## projectSnapMarks drops a whole guide line when one end is behind the camera rather than clipping it at the near plane
- where: packages/kernel3d/src/snap/marks.ts:45 (projectSnapMarks)
- scenario: the camera sits low over a grid. A snap line runs from the probe, in view, to a target behind the near plane. `projectPoint(m.to)` is null, so the visible part of the line is not drawn either, and the snap fires with no guide shown. `projectAabbToScreen` in the same package clips edges at the near plane for exactly this reason. The docstring states the drop, so the line marks get a different answer than boxes do.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/snap/marks.ts, packages/kernel3d/src/project.ts
- size: function
- cause: no near-plane clipping for segments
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

<!-- done: 5 findings, files read: 9 -->
