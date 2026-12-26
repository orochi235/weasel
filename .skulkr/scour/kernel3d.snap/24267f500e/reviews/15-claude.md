## A level drag of a solid whose origin is not at its middle outruns the pointer
- where: packages/kernel3d/src/screenPose.ts:78 (levelAnchor)
- scenario: The drag is cast from the middle of the node's screen box onto the plane through the node's `position`. For a solid standing on its origin (`bounds` with local y 0..5), that middle is seen above the plane, so its ray meets the plane well behind the node. Camera distance 10, pitch 0.2, target (0,1,0): the eye is about 3 up and the box middle about 2.5 up at distance 9.8, so the ray lands about 6 times as far away as the node, and a sideways drag moves the node about 6 times as far as the pointer. At pitch 0.5, distance 12 and a 4-high tower it is about 1.5 times. The function falls back to where `position` draws only when the middle misses the plane altogether, so the speed jumps from many times too fast to exact as the middle crosses the horizon. The node should follow the pointer in both cases, as it does in the existing "tall solid above the horizon" test. The snap session casts from the same anchor, so its δ is wrong by the same factor.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/screenPose.ts, packages/kernel3d/src/snap/session3d.ts
- size: function
- cause: anchor pixel is not a point of the drag plane at the node
- confidence: sure

## A box with an infinite side projects to nothing, so a floor cannot be marqueed, dragged or snapped
- where: packages/kernel3d/src/screen.ts:179 (projectAabbToScreen)
- scenario: `NodeBounds` says "A side may be infinite, as a floor's are". For `{min:{-∞,-0.1,-∞}, max:{∞,0,∞}}` the corners go through `transformPoint4` as `0·∞` or `∞−∞`, giving NaN clip coordinates (or a NaN `t` from `∞/∞` in `depthSpan`), every edge is skipped and the answer is `null`, documented as "none of the box lies between the near and far planes". Ray picks do hit the floor, but `getBounds` answers off-screen, a marquee over it never selects it, `translate` returns the pose unchanged, and a snap session's `anchor` is null, so the floor a press selects cannot be dragged. It should cover the part of the pane the clipped box draws on, or a finite stand-in for it.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/screen.ts, packages/kernel3d/src/screenPose.ts
- size: function
- cause: infinite corners multiplied through the projection
- confidence: sure

## A move's snap box takes in hidden descendants, which are not drawn
- where: packages/kernel3d/src/snap/probes3d.ts:38 (subjectOf)
- scenario: Move a group holding a visible cube at x=0 and a child with `hidden: true` at x=10. The loop over `withDescendants` unions every descendant's box with no visibility gate, so the probes are the corners, sides and center of a box from -0.5 to 10.5. The drag snaps an invisible edge to other nodes, and the visible cube's right side and center offer no probe. `axisHandles`, which uses the same subject, draws its arrows at x=5, in empty space. The same holds for a child on a hidden layer and for children consumed by a container. `boxIndex.ts` leaves those same nodes out as targets (`DRAWS_SELF`), so the two sides of one snap disagree on what is there. Undrawn descendants should be left out, falling back to all when nothing in the subject draws.
- evidence: read
- severity: medium
- size: function
- cause: no nodeGates check on subject boxes
- confidence: likely

## `withAabb` answers a NaN pose for a primitive with an infinite side
- where: packages/kernel3d/src/pose3.ts:128 (withAabb)
- scenario: `local = {min:{x:-∞,y:-0.1,z:-∞}, max:{x:∞,y:0,z:∞}}`, which `aabbOfPose` handles (`transformAabb` documents infinite sides). `withAabb(pose, aabbOfPose(pose, local), local)`, or the same box raised by 1 in y: the extent is ∞ before and after, `sameExtent` compares `∞ − ∞ = NaN` and says no, and `ratio` is `∞/∞ = NaN`, so scale and position come back NaN. Even on the only-moved path, `box.min.x - now.min.x` is `-∞ − -∞ = NaN`. A side infinite in both boxes should keep its scale, and its position should come from a finite end or stay as it was.
- evidence: read
- severity: low
- size: function
- cause: infinite extents subtracted and divided
- confidence: sure

## A move constrained to the second ground axis nudges the coordinate it should hold
- where: packages/kernel3d/src/snap/landing.ts:98 (landingOf)
- scenario: Shift-drag along world z with up +y. `inputFlat3d` returns `stepLine`'s direction `u·cos(π/2) + v·sin(π/2)`, whose x is 6.1e-17, not 0. `input.dirs.every((d) => d[k] === 0)` is then false for x, so the branch that keeps `from`'s value is not taken: for `from.x = 0.3` and a drag of 10 along z, `to.x` is about 0.3000000000000006, stored in the scene. A half turn, `sin(π)`, does the same to z on a drag toward -x. The doc promises an axis the input does not move along keeps `from`'s value. Nodes that shared an exact plane no longer do, and `planesOf` groups planes by exact value, so their shared plane splits in two. The step direction should be cleaned to exact axes, or the test made relative to the direction's size.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/snap/plane.ts, packages/kernel3d/src/snap/landing.ts, packages/geom/src/snap/stepLine.ts
- size: line
- cause: exact-zero test on a direction built with cos/sin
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
