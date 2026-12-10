## poseFromBounds inflates the pose under any tilted camera: it takes the world AABB of a view-aligned slab
- where: packages/kernel3d/src/screenPose.ts:103 (poseFromBounds)
- scenario: an orbit camera with nonzero pitch and yaw (the ordinary 3D view) and a drag-rect `bounds`. The four corners lie on the camera-facing plane and are pushed ±half along `plane.normal` (the camera's forward), so the eight points form a box rotated with the camera. `aabbOfPoints` then takes that rotated box's world AABB, which at pitch 45° / yaw 45° is roughly 1.5–1.7× larger per axis than the rectangle. The pose that comes back (`scale = box.max - box.min`) projects to a screen rect well beyond `bounds`, so `fromBounds(getBounds(p))` grows the node on every pass. It should be a box whose screen footprint is `bounds`. It is exact only when the camera looks straight down a world axis.
- evidence: read
- severity: medium
- size: function
- cause: AABB of a camera-rotated slab used as extents
- confidence: likely

## remappedPose scales about pose.position, not about the screen anchor it moved, so a primitive whose local box is off-center drifts on resize
- where: packages/kernel3d/src/screenPose.ts:69 (remappedPose)
- scenario: a node whose local box is not centered on its origin (say a mesh with its origin at its base, local box y ∈ [0, 1]), resized 2× from its top-left handle. The code puts the screen box's center at `to` by translating `position`, then multiplies `scale` by k about `position`. That shifts the box center by (k−1)·R·(center offset), so the node's screen box lands off the `dst` rectangle by that much. It should apply the scale about the anchor it maps, for example by moving position by the mapped delta minus (k−1)·quatRotate(rotation, localCenter·scale).
- evidence: read
- severity: low
- size: function
- cause: scale pivot is the position, translation pivot is the box center
- confidence: likely

## remappedPose's geometric mean collapses when one extent of the source rect is zero
- where: packages/kernel3d/src/screenPose.ts:70-71,82 (remappedPose)
- scenario: a node whose screen box is flat on one axis (src.width === 0, e.g. a plane seen edge-on), resized so its height doubles. kx falls back to 1, so k = sqrt(1·2) ≈ 1.41 and the node grows by only 1.41 where the one extent the rectangle names asked for 2. When one axis is unnamed, the other ratio should be used alone.
- evidence: read
- severity: low
- size: line
- cause: fallback 1 enters the geometric mean
- confidence: sure

## withAabb can never resize an axis whose scale is zero
- where: packages/kernel3d/src/pose3.ts:68-72 (withAabb)
- scenario: a pose with scale.y = 0 (a flat primitive), given a target box with nonzero height. `was === 0` gives ratio 1, so scale.y stays 0 and the box comes back flat; the requested extent is silently dropped. It should either set the scale from the target extent over the local extent, or report that it cannot.
- evidence: read
- severity: low
- size: line
- cause: zero extent treated as unchanged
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

<!-- done: 4 findings, files read: 9 -->
