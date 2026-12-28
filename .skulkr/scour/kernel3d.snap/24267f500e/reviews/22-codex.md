## Translating a box that straddles the near plane overshoots the requested screen move
- where: packages/kernel3d/src/screenPose.ts:185 (poseDrawing)
- scenario: Look straight down -z with near = 1 at a unit cube centered at depth 1.25. Move its screen bounds 40 px horizontally with remapBounds, small enough that its clipped near face still supplies both horizontal extremes. The solver rejects every translated pose because the nearest corner stays at depth 0.75. The center-plane fallback moves the outline about 50 px, since the visible outline is at depth 1 and the fallback casts at depth 1.25. A 40 px translation at the same depth and scale is possible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reverse projection rejects already clipped geometry
- confidence: sure

## The screen pose solver discards an acceptable iterate when a derivative sample crosses the near plane
- where: packages/kernel3d/src/rootNear.ts:30 (rootNear)
- scenario: Resize a perspective box until its near side is within one finite-difference step of the near clip plane. If the residual is already within screen tolerance but above one thousandth of it, rootNear keeps refining. A positive scale sample clips, so poseDrawing returns null for that sample and rootNear discards the acceptable pose. The caller uses its original flat estimate even though the last valid iterate met the requested tolerance.
- evidence: read
- severity: low
- fix:
- size: function
- cause: failed derivative bypasses the tolerance check
- confidence: likely

## A visible face cannot snap when the free drag puts its probe just past the far plane
- where: packages/kernel3d/src/snap/reach3d.ts:85 (coneAt)
- scenario: Drag a box toward a visible target face near the far plane. A rear corner of the moving box can pass the far plane while the lead's drag anchor and the rest of its box stay visible. Even if the corner's free screen position is within the snap radius of its desired position on the visible target face, its reach becomes empty and boxSnapSource cannot offer the face. A small backward snap would put the corner on the visible side. The session's screen-distance measurement can already project that free position and check the snapped position.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/session3d.ts
- size: function
- cause: target depth clipping also applied to the free probe
- confidence: sure

## A visible group's level drag can fail because its empty origin is behind the camera
- where: packages/kernel3d/src/snap/probes3d.ts:29 (subjectOf)
- scenario: Select a group with no box of its own and visible child meshes offset well in front of its origin. Orbit until the group's origin is behind the near plane while the children are still visible. The session has the children's world boxes for probes but gives levelAnchor a point box at the group origin, so it cannot cast a level drag. The descriptor's fallback translation measures the same empty group origin and returns the original pose. The visible descendants could supply a cast point on the group's level plane.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/deps.ts
- size: design
- cause: group drag anchor ignores descendant geometry
- confidence: sure

## An ancestor's visibility override is ignored when building the moving subject's probes
- where: packages/kernel3d/src/snap/probes3d.ts:34 (subjectOf)
- scenario: A host previews hiding a subgroup with a scene override while its outer group remains selected. The outer group's visible sibling meshes and the hidden subgroup's distant child meshes all contribute to the snap box. Each child is read through nodeAsShown, but drawsItself climbs ancestors through the stored scene, where the subgroup is still visible. Its descendants can move the outer group's snap corners away from the geometry the user sees.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/world.ts
- size: function
- cause: ancestor gates use stored visibility
- confidence: sure

## An unbounded side can disable reverse projection at any depth
- where: packages/kernel3d/src/screenPose.ts:205 (nearestDepth)
- scenario: Supply custom bounds for a box infinite along x with finite height and depth, and look straight down -z. Move its screen bounds vertically while the box is fully between the clip planes. The depth coefficient for x is zero, so nearestDepth multiplies it by infinity and rejects every solver sample. The fallback casts at the center depth, while the vertical outline of a sufficiently small centered box is governed by its nearer face. The outline moves farther on screen than requested even though a vertical translation at unchanged depth can match the requested center.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: zero depth coefficient multiplies an infinite extent
- confidence: sure

## Files read

packages/kernel3d/src/pose3.ts
packages/kernel3d/src/project.ts
packages/kernel3d/src/rootNear.ts
packages/kernel3d/src/screen.ts
packages/kernel3d/src/screenPose.ts
packages/kernel3d/src/snap/boxIndex.ts
packages/kernel3d/src/snap/landing.ts
packages/kernel3d/src/snap/marks.ts
packages/kernel3d/src/snap/plane.ts
packages/kernel3d/src/snap/probes3d.ts
packages/kernel3d/src/snap/reach.fixture.ts
packages/kernel3d/src/snap/reach3d.ts

<!-- done: 6 findings, files read: 12 -->
