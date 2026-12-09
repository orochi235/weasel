## Inserts on tilted ground are centered off the ground
- where: packages/kernel3d/src/insert.ts:167 (createInsert3dDep)
- scenario: With up = (0, 1, 1) and a ray hitting (0, -2, 2), a click-sized insert reports center (0, 0, 2) even though that point is off the insertion plane. The center should retain the cast point, including when the gesture starts from a snapped center.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dominant-axis projection discards the ground coordinate
- confidence: sure

## A 2D aim point projects off tilted ground
- where: packages/kernel3d/src/ground.ts:43 (fromAimPoint)
- scenario: With up = (0, 1, 1), the 2D aim point (0, 2) maps to (0, 0, 2) and projects there. Unprojecting intersects the actual tilted ground at a different point. A 2D aim point should map to the ground and round-trip on a visible patch.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/aim.ts
- size: function
- cause: aim conversion treats the dominant axis as the entire ground normal
- confidence: sure

## A filtered foreground hit blocks picking the visible node behind it
- where: packages/kernel3d/src/deps.ts:92 (createPickNearest)
- scenario: Wire the helper into SceneCanvas geometry.pickEvery and place a zero-alpha box directly in front of an opaque box. The helper returns only the front id. Core's usePointPick then removes that id with the alpha gate and reports no hit. The visible rear box should be pickable.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/pickIndex.ts, packages/core/src/canvas/SceneCanvas/usePointPick.ts, packages/core/src/core/adapters/types.ts
- size: design
- cause: nearest-hit reduction occurs before the canvas applies its per-node gates
- confidence: sure

## An unrelated preview can revive a camera from an earlier gesture
- where: packages/kernel3d/src/deps.ts:49 (createCastableViewportReader)
- scenario: Move a node with a valid viewport and finish the gesture. Make the viewport degenerate, then apply an override to a different node, such as a live style preview. A nudge of the first node can now translate through the cached camera from the earlier move, although the current viewport cannot cast. Only the gesture that established the fallback should be able to keep using it.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: any scene override is treated as proof of gesture continuity
- confidence: sure

## Camera option methods run with the returned dep as their receiver
- where: packages/kernel3d/src/createCameraDep.ts:34 (createCameraDep)
- scenario: Pass an options object whose set method stores the new camera in this.camera and whose world viewport reads options.camera. Orbit calls dep.set, which assigns dep.camera and leaves the viewport unchanged. Receiver-dependent home, origin, and limits methods likewise read from the wrong object.
- evidence: read
- severity: low
- fix:
- size: function
- cause: options methods are copied to another object without preserving their receiver
- confidence: sure

## Insert detaches a method-based viewport from its world
- where: packages/kernel3d/src/insert.ts:157 (createInsert3dDep)
- scenario: Supply a world with viewport() returning this.pane. Picking and camera deps invoke it through world, but insert destructures it and invokes it as a standalone function. The first build or commit throws when it reads this.pane.
- evidence: read
- severity: low
- fix:
- size: line
- cause: viewport method loses its receiver
- confidence: sure

## Updating a world's up leaves existing drag and insert deps on the old plane
- where: packages/kernel3d/src/deps.ts:207 (createPoseDescriptor)
- scenario: Build the deps for a Y-up world, then replace world.up with +Z in a host that lets the user switch the up axis. The camera and picking read +Z on the next call, but unsnapped translate still holds Y fixed and insert still casts and sizes the footprint on the old Y-up ground. Gestures should use the same up as the camera.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/insert.ts
- size: function
- cause: up and its derived axes are captured at factory creation while the viewport reads up live
- confidence: sure

## The node factory loses its options receiver in both build and commit
- where: packages/kernel3d/src/insert.ts:151 (createInsert3dDep)
- scenario: Pass node as an InsertOptions method that reads this.world to choose a layer from the scene. nodeMinter calls the extracted function directly, so this is undefined and the first attempt to insert throws.
- evidence: read
- severity: low
- fix:
- size: line
- cause: node method is passed as a bare callback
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
packages/kernel3d/src/lines/head.ts

<!-- done: 8 findings, files read: 10 -->
