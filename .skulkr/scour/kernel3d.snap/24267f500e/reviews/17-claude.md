## A tall solid whose screen middle sits just below the horizon flies off when dragged
- where: packages/kernel3d/src/screenPose.ts:78 (levelAnchor)
- scenario: `levelAnchor` takes the middle of the screen box whenever its ray meets the level plane at all, however far away. Camera `distance: 10, pitch: 0, target: {0, 3.2, 0}`, a solid standing on its position at the origin with bounds y 0..6. The box's middle draws near y = 3, just under the horizon at 3.2, so its ray meets y = 0 about 150 units out. A 20 px sideways drag is then measured at that depth, and the solid moves about 15 times as far as the pointer; a vertical drag of a few px moves it by tens of units. Raise the solid slightly so the middle misses the plane and the fallback to `position` tracks the pointer correctly. Both `translate` and the snap session use this anchor. It should measure from a point at the node's own depth (where `position` draws) once the middle's cast lands far from the node.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/screenPose.ts, packages/kernel3d/src/snap/session3d.test.ts
- size: function
- cause: any cast onto the plane is accepted as the anchor, whatever its depth
- confidence: sure

## `withAabb` answers a pose of NaN for a primitive with an infinite side
- where: packages/kernel3d/src/pose3.ts:128 (withAabb, ratio; also sameExtent at 57 and mid at 137)
- scenario: a floor, `local = {min: {-Infinity, -0.1, -Infinity}, max: {Infinity, 0, Infinity}}` (`NodeBounds` says a side may be infinite, "as a floor's are", and `transformAabb` supports it), moved up by 1: `withAabb(pose, {same x and z, y + 1}, local)`. `sameExtent` computes `Infinity - Infinity = NaN` and answers false, `ratio` is `Infinity / Infinity = NaN`, so scale.x and scale.z are NaN, and `mid` of the infinite sides makes the position NaN. The move-only branch would also give NaN from `box.min.x - now.min.x`. Expected: the scale and x/z position kept, y moved by 1.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/pose3.ts, packages/kernel3d/src/pose3.test.ts
- size: function
- cause: extent arithmetic on infinite sides
- confidence: sure

## `projectAabbToScreen` answers null, meaning "not drawn", for a box with an infinite side
- where: packages/kernel3d/src/screen.ts:183 (projectAabbToScreen)
- scenario: a floor whose `World3d.bounds` is infinite in x and z, in plain view. The corners go through `transformPoint4` as `Infinity * m`, giving infinite or NaN clip coordinates (`0 * Infinity`, `Infinity - Infinity`), `depthSpan` rejects them or the final finite check fails, and the answer is null, documented as "none of the box lies between the near and far planes". So `getBounds` reports the floor OFF_SCREEN, a marquee over it misses it, and `levelAnchor` never runs, so neither `translate` nor a move session moves it, though a ray pick selects it and the snap sources support it. It should clip the unbounded box to the depth range (or the pane), as `transformAabb` handles infinite sides by direction.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/screen.ts, packages/kernel3d/src/screen.test.ts
- size: design
- cause: infinite corners projected as points
- confidence: sure

## A selection holding an unbounded node has a NaN center, so it has no axis handles and cannot be axis-moved
- where: packages/kernel3d/src/snap/probes3d.ts:39 (subjectOf; also boxProbes at 61)
- scenario: select a floor with bounds infinite in x and z, alone or with a cube. `subjectOf` returns the infinite union, and every reader takes `(min + max) / 2 = -Infinity + Infinity = NaN` on x and z: `axisHandles` projects a NaN center and draws nothing, and a `req.along` move session gets a null anchor every frame and stays at `rest`, so the floor cannot be raised along y. `boxProbes` emits NaN `center` and `box.center` probes, and no other probe with finite coordinates, so a cube moved together with the floor snaps to nothing. The subject should fall back to a finite point (the anchor's position) on an axis with no finite middle.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/snap/probes3d.ts, packages/kernel3d/src/snap/session3d.ts, packages/kernel3d/src/axisMove/handles.ts
- size: function
- cause: midpoint of an infinite extent
- confidence: sure

## A moved group's snap box and axis handles count its hidden descendants
- where: packages/kernel3d/src/snap/probes3d.ts:35 (subjectOf)
- scenario: a group with a visible cube at x = 0 and a child at x = 20 hidden by `setHidden` (or by its layer). `subjectOf` unions the boxes of everything under the ids with no visibility gate, so the subject box spans x -0.5..20.5. Dragging the group snaps the invisible corners and center rather than the visible cube's sides, and `axisHandles` draws the arrows at x = 10, in empty space. The target side answers the same question the other way: `boxesOf` in boxIndex.ts drops nodes without `DRAWS_SELF`. The subject should be the boxes that draw, falling back to the anchor's box when none does.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/probes3d.ts, packages/kernel3d/src/snap/session3d.test.ts
- size: function
- cause: visibility gate applied to targets but not to the subject
- confidence: likely

## `planeBasis` and `groundAxes` give different ground directions for an oblique up
- where: packages/kernel3d/src/snap/plane.ts:14 (planeBasis)
- scenario: `world.up = {x: 0.7, y: 0.6, z: 0.39}`. `groundAxes` picks x as up's axis and projects world y onto the ground for `dirs.u`; `planeBasis` projects world x, since `|n.x| < 0.9`. The two directions are about 43 degrees apart, neither parallel nor perpendicular. So `groundGridSource`'s lines and the Shift axis constraint run askew to the ground's own directions, the ones `toAimPoint`/`fromAimPoint` lay a 2D world along. They also differ for `|n.x| >= 0.9` whenever both y and z are nonzero. One function should answer both.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/snap/plane.ts, packages/kernel3d/src/ground.ts
- size: function
- cause: two copies of the ground basis with different axis choices
- confidence: sure

## A constrained move cut short at the far plane leaves the line it is held to
- where: packages/kernel3d/src/screenPose.ts:116 (heldInReach)
- scenario: a level move with `origin` off the anchor and `constrain: {step}`, Shift held, whose held line runs past the far plane. `inputFlat3d` holds δ to a line `on + t·dir` that does not pass through δ = 0, but `heldInReach` shortens by `scaleBy(delta, s)`, toward δ = 0. The result is `s·on + s·t·dir`, off the line by `(1 - s)·on`. With an origin 2 units to the side and s = 0.5 the node lands 1 unit off its angle. It should shorten along the held line.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/screenPose.ts, packages/kernel3d/src/snap/session3d.ts
- size: function
- cause: shortened toward the press rather than along the input flat
- confidence: likely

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

<!-- done: 7 findings, files read: 12 -->
