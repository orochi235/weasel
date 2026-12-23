## A move can lose its camera after the first preview frame
- where: packages/kernel3d/src/deps.ts:57 (createCastableViewportReader)
- scenario: Move a single selected solid with snapping off, then collapse its pane to zero width between the first and second drag updates. The move action installs its override after computing the first frame, so the cached viewport was recorded with no held IDs. The second frame refuses that viewport and translate returns the starting pose, instead of continuing through the camera that produced the preview.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/action.ts
- size: design
- cause: viewport lifetime inferred from overrides written after the cast
- confidence: sure

## The node insert option accepts a world that makes dep construction throw
- where: packages/kernel3d/src/insert.ts:77 (InsertOptions)
- scenario: Switch a viewport-only custom mint to the documented node factory option and keep the same world with viewport and up. The options still typecheck, but createInsert3dDep throws before any insert because nodeMinter requires a scene. The node branch should require the scene in its declared type.
- evidence: read
- severity: medium
- size: design
- cause: both union branches share the optional scene declaration
- confidence: sure

## The published layoutLine signature cannot accept the documented tip segment
- where: packages/kernel3d/src/lines/head.ts:75 (layoutLine)
- scenario: Follow the kernel3d changelog's layoutLine API and pass the visible tip segment as a fourth argument for a perspective arrow. It fails typechecking because the exported function accepts three arguments. The pass supplies its own cap in lines/screen.ts, but the public helper offers no corresponding input.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/index.ts, packages/kernel3d/src/lines/screen.ts
- size: function
- cause: documented tip input absent from the public layout helper
- confidence: sure

## A move with the default 3D snap dep can jump beyond the far plane
- where: packages/kernel3d/src/deps.ts:265 (createPoseDescriptor.translate)
- scenario: In a shallow orbit view, move a visible cube toward the horizon until its pointer ray intersects the cube's level plane just beyond the far clip plane. With no snap dep, draggedOnLevel stops the cube at the visible reach. With createSnap3dDep(world) and no sources, the session still returns a world landing from the unbounded ray and translate applies it before checking reach, making the cube disappear. Moving slightly farther past the horizon removes the landing and brings the cube back.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/session3d.ts, packages/kernel3d/src/screenPose.ts
- size: function
- cause: snap landings bypass the move reach limit
- confidence: sure

## A collapsed parent can leave a rotated child extending along the collapsed axis
- where: packages/kernel3d/src/composePose3.ts:38 (POSE3_COMPOSITION.compose)
- scenario: Give a group identity rotation and scale (0, 1, 1), then give its unit-cube child a quarter turn about z. Its x position collapses onto the group's yz plane but its surviving local y extent rotates into world x, so the cube extends sideways across the plane. The documented zero-axis collapse calls for all of the child's geometry to lie in the group's yz plane.
- evidence: read
- severity: medium
- size: design
- cause: zero scale applied in child axes rather than the collapsed frame
- confidence: sure

## Files read

packages/kernel3d/src/composePose3.ts
packages/kernel3d/src/createCameraDep.ts
packages/kernel3d/src/deps.ts
packages/kernel3d/src/ground.ts
packages/kernel3d/src/icons.gen.ts
packages/kernel3d/src/icons.table.ts
packages/kernel3d/src/index.ts
packages/kernel3d/src/insert.ts
packages/kernel3d/src/kitSettings.ts
packages/kernel3d/src/lines/cover.ts
packages/kernel3d/src/lines/head.ts

<!-- done: 5 findings, files read: 11 -->
