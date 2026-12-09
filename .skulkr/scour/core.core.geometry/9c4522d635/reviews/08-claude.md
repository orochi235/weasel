# Findings: core.core.geometry

## RECT_POSE_DESCRIPTOR animates a skewed pose's `transform` differently through `axes` than through `lerp`
- where: packages/core/src/core/geometry/poseDescriptor.ts:139 (RECT_POSE_DESCRIPTOR.axes)
- scenario: animate a rect pose with `transform: [1, 0.5, 0, 1]` to the same box with no transform through `scenePoseTarget` (which uses `descriptor.axes` via `poseAxes`/`liveAxes` in `animation/poseTarget.ts`). `axes` has no transform axis, and `from` copies `like`'s fields; `like` is the committed pose, and the target commits the destination as the animation starts. So the skew jumps to its end value on the first frame while x/y/width/height ease. `lerp` on the same descriptor interpolates the transform's four entries (lines 125-132). The same question gets two answers: an animation driven through `lerp` eases the skew, and one driven through `axes` snaps it.
- evidence: read
- severity: medium
- fix: packages/core/src/core/geometry/poseDescriptor.ts
- size: function
- cause: transform missing from the axis set that lerp interpolates
- confidence: likely

## A Path pose's lerp and its axes keep the near end's float32 `origin`, so a midpoint far from it loses precision
- where: packages/core/src/core/geometry/pathPoseDescriptor.ts:56 (pathPoseDescriptor.lerp); also :88 (axes.from) and :92 (axes.add)
- scenario: `a` is a polygon near (0, 0) with no `origin`, and `b` is the same shape at x ≈ 2e6 with an `origin` beside it. `lerp(a, b, 0.4)` picks `near = a` and writes `coordsFrom(undefined, mid)`, which stores coordinates around 8e5 in a Float32Array, on a 1/16 grid, so the shape's vertices shimmer and snap mid-flight. `axes.from` and `axes.add` likewise measure from `like.origin` / `p.origin`, however far the axes have moved the shape. The fix is to pick an origin for the result (`originFor(mid)`), not to inherit one.
- evidence: read
- severity: low
- size: function
- cause: origin inherited instead of chosen for the new coordinates
- confidence: likely

## `booleanOfPaths('subtract', [])` throws where the other three ops accept an empty list
- where: packages/core/src/core/geometry/booleanOfPaths.ts:19 (booleanOfPaths)
- scenario: with no operands, `union`, `intersect` and `exclude` hand `[]` to their variadic geom op, which returns an empty path. `subtract` calls `pathUnion()` for the front and then `pathSubtract(paths[0]!, front)` with `paths[0]` undefined, so it throws while reading the operand. One operand behaves as expected (it subtracts the empty union). The empty case is reachable: a boolean group whose children were all deleted.
- evidence: read
- severity: low
- size: line
- cause: non-null assertion on paths[0]
- confidence: likely

## Files read
packages/core/src/core/geometry/autoPoseDescriptor.ts
packages/core/src/core/geometry/booleanOfPaths.ts
packages/core/src/core/geometry/circlePose.fixture.ts
packages/core/src/core/geometry/inkExtents.ts
packages/core/src/core/geometry/pathPoseDescriptor.ts
packages/core/src/core/geometry/poseDescriptor.ts
packages/core/src/core/geometry/rectPose.ts
packages/core/src/core/geometry/regionHit.ts
packages/core/src/core/geometry/rotatedRect.ts
packages/core/src/core/geometry/targetFrame.ts
packages/core/src/core/geometry/unionBounds.ts
packages/core/src/core/geometry/vec2.ts

<!-- done: 3 findings, files read: 12 -->
