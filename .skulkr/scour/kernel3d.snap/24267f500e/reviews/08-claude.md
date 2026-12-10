## withAabb applies each world axis's resize ratio to the same-named local scale, so a rotated pose is resized along the wrong axis
- where: packages/kernel3d/src/pose3.ts:66 (withAabb)
- scenario: pose rotated 90° about z, scale (2,1,1), UNIT_CUBE local. World box extents are x=1, y=2. Ask for a box 2 wide and 2 tall: k = (2,1,1) goes onto `scale.x`, which is world y after the rotation, so the scale becomes (4,1,1) and the world box comes out x=1, y=4, not the 2×2 that was asked for. The doc says a rotated box "only approximates". For a quarter turn the result is the transpose, not an approximation. It is reached through `fromBox3: (box, p) => withAabb(p, box)` in a solid frame (`.changeset/diagram-force3.md`), so resizing any rotated solid stretches it along the wrong side. Expected: map each world ratio back through the rotation, for example onto the local axis that projects most strongly on that world axis (the axes match exactly for quarter turns), or solve with |R|·(scale·localExtent) = target extent.
- evidence: read
- severity: medium
- size: function
- cause: world-axis ratio applied to local-axis scale without rotating it
- confidence: sure

## poseFromBounds inflates the box under any oblique camera, so the pose it returns projects larger than the bounds it was built from
- where: packages/kernel3d/src/screenPose.ts:103 (poseFromBounds)
- scenario: a camera pitched 45° (forward (0,-1,-1)/√2), with a drawn bounds whose corners land 1×1 world units apart on the view plane. The rectangle is tilted in world space, so it spans 1 on x and 0.707 on both y and z. Extruding it ±0.5 along the tilted forward adds 0.707 to y and to z, and the AABB of those points comes out 1 × 1.414 × 1.414. So `fromBounds` (deps.ts:242, used by insert and similar) gives a solid whose `getBounds` is about 40% taller on screen than the rectangle the user drew. The docstring's claim that "the third extent … is the mean of the two it does" holds only when the camera looks down a world axis. Expected: the world-axis box's screen projection should match `bounds` (`getBounds(fromBounds(b)) ≈ b`), for example by solving for the extents rather than taking the AABB of the tilted slab.
- evidence: read
- severity: medium
- size: function
- cause: AABB of a camera-facing slab used as the extents of an axis-aligned box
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
