## A level drag of a solid whose screen middle sits just under the horizon flings the node many times too far
- where: packages/kernel3d/src/screenPose.ts:75 (levelAnchor)
- scenario: Camera `{ distance: 10, pitch: 0, target: { x: 0, y: 1, z: 0 } }` (eye height 1) and a figure based at y = 0 whose `bounds` is 1.9 tall. Its screen middle (about y = 0.95) is just under the horizon, so `castOntoPlane` succeeds, but the ray meets the ground about 200 units away while the node stands 10 away. `draggedOnLevel` and the snap session then measure the drag out there, so a sideways drag of 10px moves the node about 20 times what the pointer covers at the node. Make the same figure 6 tall and the middle is above the horizon, the anchor falls back to where `position` draws, and the drag tracks the pointer (the existing "tall solid" test). The fallback should not wait for the cast to fail: the anchor has to land on the plane near the node (the position's own screen point, or a middle whose cast is at a comparable depth).
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/screenPose.ts, packages/kernel3d/src/snap/session3d.test.ts, packages/kernel3d/src/screenPose.test.ts
- size: function
- cause: anchor chosen by "does the middle cast at all", not by where it casts relative to the node
- confidence: sure

## A box with an infinite side projects to nothing, though the camera draws it
- where: packages/kernel3d/src/screen.ts:167 (projectAabbToScreen)
- scenario: `NodeBounds` says a side may be infinite, "as a floor's are". For a floor box (x and z from -Infinity to Infinity, y from -0.1 to 0) every corner goes through `transformPoint4` as `m * Infinity` summed with `0 * Infinity` or an opposite infinity, giving NaN clip coordinates. `depthSpan` drops every edge and the function answers `null`, documented as "none of the box lies between the near and far planes". A floor filling the pane is therefore missed by every marquee (`inScreenRect`), has no screen box (`screenBoxOf`, `getBounds` answers off-screen), and cannot be moved: `translate` gets no box and returns the pose, and the move snap session gets no anchor. A ray pick on the same floor is handled, so a click selects what a marquee and a drag cannot touch. It should clip the infinite edges by their direction (homogeneous points at infinity) and answer the part on screen, or a stated bound.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/screen.ts, packages/kernel3d/src/screenPose.ts
- size: function
- cause: infinite corners pushed through the matrix as ordinary points
- confidence: sure

## A 3D move snaps the box of hidden descendants, which offer no targets and are not drawn
- where: packages/kernel3d/src/snap/probes3d.ts:39 (subjectOf)
- scenario: Move a group holding a visible cube at x = 0 and a `hidden: true` cube at x = 10 (or one on a hidden layer, or a child of a `consumesChildren` container). `subjectOf` unions the box of everything from `withDescendants` with no draw gate, so the probes are the corners, sides and center of a box running to x = 10.5. The visible cube's own right side and center never align to anything, and the group snaps, with marks, to positions of something the user cannot see. `axisHandles` puts its handles about the same box. The target side (`boxesOf` in boxIndex.ts) gates on `DRAWS_SELF`, and 2D's drawn box leaves hidden members out (core's `drawnBounds.ts`), so the 3D subject answers the question differently from both.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/probes3d.ts, packages/kernel3d/src/snap/session3d.test.ts
- size: function
- cause: the subject's box union skips the draw gate its targets use
- confidence: sure

## `withAabb` answers a NaN pose for a primitive with an infinite side
- where: packages/kernel3d/src/pose3.ts:121 (withAabb)
- scenario: `local` is a floor, infinite along x and z and finite in y, as `transformAabb` and `NodeBounds` support. Raise it by 1: `now` and `box` both run -Infinity to Infinity along x. `sameExtent` computes `Infinity - Infinity = NaN` and answers false, so `ratio('x')` is `Infinity / Infinity = NaN` and the returned scale is NaN. `mid(box, 'x')` is NaN too, so the position is as well. Even the move-only branch would subtract `-Infinity - -Infinity`. The pose should keep its scale and position along an axis whose infinite sides are unchanged, and take the finite axis's move; instead a NaN pose is written to the scene.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/pose3.ts, packages/kernel3d/src/pose3.test.ts
- size: function
- cause: differences of equal infinities
- confidence: sure

## A move's center probe is NaN when anything in the subject has an infinite side, and an axis move of it is dead
- where: packages/kernel3d/src/snap/probes3d.ts:62 (boxProbes)
- scenario: Move a cube along x by its axis handle together with a floor (or a group holding one), the floor's `bounds` infinite in x and z. The union box is -Infinity to Infinity there, so `scale(add(min, max), 0.5)` is NaN on x and z. All 8 corners and `box.min` / `box.max` hold infinite coordinates and `coneAt` rejects every one of them, so a level move led by the cube snaps to nothing, not even by the cube's own finite sides. For a move along an axis the session centers its plane on the same NaN point (`frameOf`), so no frame casts and the drag does nothing at all. A subject with an unbounded member should be probed and centered by its finite extents, falling back to the lead's box.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/snap/probes3d.ts, packages/kernel3d/src/snap/session3d.ts
- size: function
- cause: center taken as the mean of opposite infinities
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

<!-- done: 5 findings, files read: 12 -->
