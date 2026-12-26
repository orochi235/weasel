## A solid whose screen middle sits just below the horizon of its level plane is dragged many times faster than the pointer
- where: packages/kernel3d/src/screenPose.ts:78 (levelAnchor)
- scenario: Camera `{ distance: 10, pitch: 0, target: { x: 0, y: 1, z: 0 } }` (eye at height 1), a solid standing on the ground with `position.y = 0` and a 1x1.9x1 box from y 0 to 1.9. Its screen box runs from +0.9/9.5 to -1/9.5 about the horizon, so the box's middle is 0.0053 below it and the ray through it meets the plane y = 0 at depth about 190, though the node stands at depth 10. `levelAnchor` accepts that because it only asks whether the middle casts at all. The drag is then measured at depth 190: a drag that should move the node 1 unit moves it about 19. At height 1.99 the middle casts at depth about 1900, past the default far plane of 1000, and `dragOnLevel` takes that as its `reach` ("a node already past the far plane"), so the node may fly past the far plane too. At height 2.01 the middle misses the plane and the function falls back to `position`, which drags correctly, so the speed jumps between neighboring heights. Expected: anchor at `position` (or at the node's own depth) whenever the middle's cast lands well away from the node, certainly past the far plane. `translate` and the snap session both use this anchor.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/screenPose.ts, packages/kernel3d/src/snap/session3d.ts
- size: function
- cause: anchor accepted for casting anywhere on the plane, however far behind the node
- confidence: sure

## A box with an infinite side projects to nothing, or to only its finite end
- where: packages/kernel3d/src/screen.ts:167 (projectAabbToScreen)
- scenario: `NodeBounds` says "A side may be infinite, as a floor's are". For a floor `{ min: (-Inf, -0.1, -Inf), max: (Inf, 0, Inf) }` in plain view, every corner multiplies infinities of opposite sign (or 0 * Infinity) in `transformPoint4`, so every clip corner is NaN, `depthSpan` returns null for each edge and the function answers `null`, documented as "none of the box lies between the near and far planes". So `getBounds` says OFF_SCREEN, a marquee over the visible floor never selects it, `translate` leaves it where it is, and a snap session on it has no anchor. A column infinite only in +y under a level camera keeps the four finite bottom edges and drops the rest, so it is outlined as its base alone and a marquee over its shaft misses. Expected: the part of the infinite box that the camera draws, as `transformAabb` and `boxSnapSource` handle infinite sides.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/screen.ts
- size: function
- cause: infinite corners pushed through a matrix multiply
- confidence: sure

## A moved group's snap box counts hidden descendants, which the target side leaves out
- where: packages/kernel3d/src/snap/probes3d.ts:35 (subjectOf)
- scenario: A group holds a visible cube at x = 0 and a hidden one at x = 20 (its own `hidden` flag, or a hidden layer). Moving the group unions `boxAt` over `withDescendants` with no draw gate, so `box.max`, the center and the corner probes sit on the box out to x = 20.5. The group snaps by invisible edges and never by the visible cube's right side, and `axisHandles`, which reads the same box, draws the arrows at x = 10 in empty space. `snapBoxes` in boxIndex.ts gates the same question with `nodeGates(...).parts & DRAWS_SELF`, so a hidden node is no target but still shapes the subject. Children a container consumes (`consumesChildren`) are counted the same way. Expected: union only what draws itself, falling back to the anchor's box when nothing does.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/probes3d.ts
- size: function
- cause: subject union has no visibility gate
- confidence: sure

## `withAabb` answers a NaN pose for a local box with an infinite side, even for a plain move
- where: packages/kernel3d/src/pose3.ts:121 (withAabb)
- scenario: A floor's local box `{ min: (-Inf, -0.5, -Inf), max: (Inf, 0.5, Inf) }`, which `aabbOfPose` supports. `withAabb(pose, aabbOfPose(pose, floor), floor)`, or the same box moved up by 1, should return the pose, moved. In `sameExtent`, `was` and `to` are both Infinity, so `Math.abs(to - was)` is NaN and the comparison is false; `ratio` is then Infinity / Infinity = NaN, `scaledAlong` spreads it (through `0 * NaN`) to every axis of the scale, and `mid` of an axis infinite both ways is NaN, so the position is NaN too. Were the extents judged the same, the move branch would still give NaN from `box.min.x - now.min.x`. Expected: axes infinite in both boxes keep scale and position, the finite ones follow the box.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/pose3.ts
- size: function
- cause: Infinity minus Infinity in extents, ratio and midpoint
- confidence: sure

## One unbounded member takes away a whole selection's side-to-side snap probes and its axis handles
- where: packages/kernel3d/src/snap/probes3d.ts:35 (subjectOf, boxProbes)
- scenario: Select a cube and a floor whose bounds are infinite in x and z, and drag by the cube. The union is infinite in x and z, so all 8 corners, `box.min` and `box.max` are at infinite places and the centers are NaN. `createSnapReach3d` gives such probes no reach and `resolveSnap` drops them as non-finite, so nothing the cube passes snaps, though the cube alone would. `axisHandles` projects the NaN center and returns no handles at all. The sources go out of their way to offer an unbounded box's finite features as targets; the subject side has no such rule. Expected: union the finite boxes (or finite axes) where there are any.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/snap/probes3d.ts
- size: function
- cause: infinite sides unioned into the subject box
- confidence: likely

## `heldInReach` pulls a constrained move off its constraint line when it cuts it at the far plane
- where: packages/kernel3d/src/screenPose.ts:110 (heldInReach)
- scenario: A level move begun with `constrain: { step }` and an `origin` away from the anchor, with constrain held, runs on the line `about + t * dir`, `about` nonzero (`inputFlat3d`). Where the resolved free delta passes the far plane, `heldInReach` scales `delta` toward zero. Zero is the anchor, which is not on that line, so the shortened delta leaves the line and the landing stands at an angle from the origin that is no multiple of the step. Expected: cut back along the input line to where it meets the depth limit. A plain or `'axis'` move passes through zero and is unaffected.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/screenPose.ts, packages/kernel3d/src/snap/session3d.ts
- size: function
- cause: delta shortened toward the anchor rather than along the input flat
- confidence: likely

## A Shift-locked move along one ground axis writes rounding dust into the other
- where: packages/kernel3d/src/snap/landing.ts:92 (landingOf)
- scenario: Shift-drag a node at x = 0 along z by 5 with +y up. `stepLine` builds the direction at 90 degrees as `(cos(pi/2), 0, sin(pi/2))` = `(6.1e-17, 0, 1)`, and at 180 degrees with a z part of 1.2e-16. `landingOf` keeps `from`'s value only on an axis where every input direction is exactly 0, so x is not kept and the stored landing is `x: 3e-16` rather than 0. The doc says an axis no input direction moves along keeps its value, and `landing` exists so coordinates are stored exactly. `groundAxes` already treats a component under 1e-12 as rounding.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/snap/landing.ts, packages/kernel3d/src/snap/plane.ts
- size: line
- cause: exact zero test on a direction built from cos and sin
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

<!-- done: 7 findings, files read: 12 -->
