# core.core.geometry

**Frozen SHA** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Independent defensive review, starting with ownership handoffs and cleanup.  
**Snapshot** Reviewed the supplied source snapshot. It had no Git metadata for independent SHA verification.

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 3 | 3 |

## CCG-001 — Untransformed targets share a mutable frame

**Location** `packages/core/src/core/geometry/targetFrame.ts:22`  
**Severity** Medium  
**Behavior** Changing the frame returned for one untransformed target can corrupt coordinate conversion and hit testing for unrelated untransformed targets.  
**Evidence** The public `targetTransformOf` returns `IDENTITY_TARGET` directly whenever `poseFrameOf` returns no frame. `TargetTransform` exposes writable properties, so a caller can set `identity` to `false` and `toLocal` to `null` on its returned value. Subsequent calls for unrelated targets receive that same object, and `worldToLocal` returns `null` for them.

## CCG-002 — Group resize loses shear when a scale axis reaches zero

**Location** `packages/core/src/core/geometry/poseDescriptor.ts:241`  
**Severity** Medium  
**Behavior** A skewed leaf can show a shorter extent along the surviving axis when a shared resize reaches zero width or height.  
**Evidence** `remapRotatedLeaf` computes the new dimensions from the rotated axes before applying the existing `transform`. When either dimension scale is zero, it returns the new box with the old transform. For a 10×10 leaf with rotation `0` and transform `[1, 1, 0, 1]`, a horizontal collapse should preserve the full 20-unit vertical span. The returned box has zero width and a 10-unit vertical span because the old shear has no width left to act on. The shared-box branch in `packages/editing/src/actions/resize/frame.ts:60` uses this helper for framed leaves.

## CCG-003 — Enclosed marquee selection drops shapes flush with the right or bottom edge

**Location** `packages/core/src/core/geometry/regionHit.ts:171`  
**Severity** Low  
**Behavior** A shape fully enclosed by a marquee can be skipped when its outline lies exactly on the marquee’s right or bottom edge. The equivalent placement against the left or top edge can be selected.  
**Evidence** A rectangle spanning `(2, 2)` to `(10, 8)` passes the bounds rejection for a marquee spanning `(0, 0)` to `(10, 10)`. The `enclosed` branch then delegates to `polygonContainsPath`, which tests every outline vertex with `polygonContainsPoint`. Its strict ray-cast comparisons exclude vertices with `x = 10` in this marquee while accepting vertices with `x = 0`.

## Files read

- `packages/core/src/core/geometry/vec2.ts`
- `packages/core/src/core/geometry/booleanOfPaths.ts`
- `packages/core/src/core/geometry/poseDescriptor.ts`
- `packages/core/src/core/geometry/autoPoseDescriptor.ts`
- `packages/core/src/core/geometry/rectPose.ts`
- `packages/core/src/core/geometry/circlePose.fixture.ts`
- `packages/core/src/core/geometry/targetFrame.ts`
- `packages/core/src/core/geometry/pathPoseDescriptor.ts`
- `packages/core/src/core/geometry/unionBounds.ts`
- `packages/core/src/core/geometry/regionHit.ts`
- `packages/core/src/core/geometry/rotatedRect.ts`
- `packages/core/src/core/geometry/inkExtents.ts`

<!-- done: 3 findings, files read: 12 -->
