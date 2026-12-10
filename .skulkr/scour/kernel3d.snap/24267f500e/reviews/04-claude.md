# kernel3d_4 findings

## poseFromBounds inflates every extent under an oblique camera, so a screen rectangle does not round-trip
- where: packages/kernel3d/src/screenPose.ts:103 (poseFromBounds)
- scenario: the camera looks along a diagonal, say forward (-1,-1,-1)/√3, which is the usual three-quarter editor view. `fromBounds` (deps.ts:244) gets a 100×100 px rectangle. The four corners land on the view plane, which is tilted against every world axis. The code then pushes them ±`half` along that tilted normal and takes the world AABB of the slab. Each world extent becomes a mix of width, height and depth, roughly 1.5–1.7× the side, rather than "the two it names plus their mean". The pose that comes back therefore projects to a screen box much bigger than `bounds`, so an insert or resize through the reverse contract draws a larger box than the one the user dragged. The doc's own claim that "the third extent is the mean of the two it does" holds only when the camera looks down a world axis.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/screenPose.ts
- size: function
- cause: AABB taken of a view-aligned slab rather than solving extents in world axes
- confidence: likely

## subjectOf reads the subject's boxes without the scene's shown overrides, unlike worldBoxes('shown')
- where: packages/kernel3d/src/snap/probes3d.ts:33 (subjectOf)
- scenario: `poseOf` is `worldPoses(scene, 'shown')`, but `boxAt(world, node, …)` gets the raw node, not `nodeAsShown(overrides, node)`. `worldBoxes(world, 'shown')` (world.ts:91-93) does apply that. Suppose a press lands while an override changes a node's data, for example a live preview or an animation that resizes it. `world.bounds` then measures the document shape at the shown pose, and the subject box and its probes are wrong. One question, "the box of a node as shown", gets two different answers.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/snap/probes3d.ts
- size: line
- cause: hand-rolled shown reading skips nodeAsShown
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
