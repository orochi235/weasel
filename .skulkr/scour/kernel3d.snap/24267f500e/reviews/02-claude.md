## withAabb treats a pure move far from the origin as a resize, drifting the scale
- where: packages/kernel3d/src/pose3.ts:66 (withAabb, `ratio`)
- scenario: a unit cube at x = 1e6 is moved by adding d to both corners of its box. Each corner rounds to ulp(1e6) ≈ 1.2e-10, so the new extent differs from the old by up to ~2e-10, while the "unchanged" tolerance is `1e-12 * |was|` = 1e-12 for extent 1. The ratio comes back 1 ± 2e-10, the move takes the rescale branch, and `scale` is multiplied by it; repeated drags compound the drift. A pure move should keep scale exactly, as the doc promises ("A box that only moves… keeps the scale exactly").
- evidence: read
- severity: low
- size: line
- cause: tolerance relative to extent, not to coordinate magnitude
- confidence: likely

## remappedPose scales by √k when the source rect has zero width or height
- where: packages/kernel3d/src/screenPose.ts:70-88 (remappedPose)
- scenario: a node whose screen box has zero width (a flat panel seen edge-on) is resized vertically, src.height 10 → dst.height 20. `kx` is forced to 1, `ky` = 2, and the uniform factor `sqrt(|kx*ky|)` is √2, so the node grows to 1.41× and its screen box ends at ~14 px tall, not the 20 px the drag asked for. With one extent undefined, the factor should be the named one (`ky`), not a geometric mean with a stand-in 1.
- evidence: read
- severity: low
- size: line
- cause: placeholder 1 for an unnamed extent fed into the geometric mean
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

<!-- done: 2 findings, files read: 9 -->
