## withAabb scales a rotated pose's local axes by the ratios of the wrong world axes
- where: packages/kernel3d/src/pose3.ts:77 (withAabb)
- scenario: a pose rotated a quarter turn about z (local x lies along world y) and a box asked twice as wide in world x and unchanged in y. `k = {x: 2, y: 1, z: 1}` is multiplied into `scale.x`, the local axis that now lies along world y, so the result's world box is twice as tall and unchanged in width: the opposite of what was asked. The doc calls a rotated box an approximation, but for a right-angle rotation, the commonest kind, the answer is exact and the code swaps the axes instead. Each world ratio should be carried to the local axis it lies along (through |R|), not applied by the axis's name.
- evidence: read
- severity: medium
- size: function
- cause: world-axis ratios applied to local scale axes
- confidence: sure

## A level drag whose cast misses the plane snaps the node back to its press position
- where: packages/kernel3d/src/screenPose.ts:56 (draggedOnLevel)
- fix: packages/kernel3d/src/screenPose.ts, packages/kernel3d/src/deps.ts
- scenario: the caller (`deps.ts:259`) passes the press pose and the cumulative screen delta. Drag a node toward the horizon on a low-pitched camera until the pointer passes above it: `castOntoPlane` returns null (`intersectRayPlane` refuses t < 0), and `draggedOnLevel` returns `pose`, the press pose. The node jumps back to where the drag began, then jumps forward again when the pointer comes back below the horizon. It should stay at its last reachable place, or clamp short of the horizon.
- evidence: read
- severity: medium
- size: function
- cause: null cast answered with the press pose
- confidence: likely

## snapBoxes with no query boxes returns every box on a key's first call and none on later ones
- where: packages/kernel3d/src/snap/boxIndex.ts:80 (snapBoxes)
- scenario: `near = []` (a `SnapCollect` with no probes, which `sources.ts:22` maps straight through). `[].every(...)` is true, so the index is consulted. On the first query at a new scene version the settled cache returns null and the scan path returns every node's box. From the second query on, the built index answers only `index.always`, usually nothing. The same input gets two answers depending on call count. Empty `near` should take one path: none (nothing reachable) on both, or every box on both.
- evidence: read
- severity: low
- size: line
- cause: scan fallback ignores `near`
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

<!-- done: 3 findings, files read: 9 -->
