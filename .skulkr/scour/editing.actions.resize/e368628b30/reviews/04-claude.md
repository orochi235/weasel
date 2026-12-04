## Shift aspect lock is broken by a policy `clampMinSize` constraint, while the data minimum keeps it
- where: packages/editing/src/actions/resize/behaviors/clampMinSize.ts:84 (clampMinSize onMove)
- scenario: resizePolicy constraints `[clampMinSize({ minWidth: 50, minHeight: 10 })]`, 100×100 rect, Shift-drag a corner inward to 20×20. `nextFrame` puts the corner on the diagonal, then `constrain` runs `clampToMinSize`, which clamps each axis on its own → 50×20, a distorted box. The data-held minimum (`place.minimum`) goes through `clampToMinSizeKeepingAspect` under the same Shift and would answer 50×50. One question (hold a minimum while aspect-locked) gets two answers; the constraint should use the aspect-keeping clamp when `ctx.modifiers`' constrain role is held.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/behaviors/clampMinSize.ts, packages/editing/src/actions/resize/frame.ts
- size: function
- cause: constraint ignores the aspect modifier
- confidence: likely

## Shift edge-drag un-flips a box stored with a negative extent
- where: packages/editing/src/actions/resize/aspect.ts:12 (edgeAspect)
- scenario: a box with a negative width (stored flipped, which `clampToMinSize` explicitly supports). Shift-drag its top or bottom edge handle: `width = Math.abs(b.height * ratio)` is always positive, and `x` is recentered with that positive width, so the free axis's sign flips and `remapBounds` mirrors the node horizontally on the first move. Same for `height` on a left/right edge handle. The free axis should keep `origin`'s sign (as `clampToMinSizeKeepingAspect` does with `signOf(a.extent)`).
- evidence: read
- severity: low
- size: line
- cause: abs() drops the origin's sign
- confidence: likely

## `commit` option leaves the previously recorded transform in place
- where: packages/editing/src/actions/resize/action.ts:62 (onEnd)
- scenario: the host passes `createResizeAction({ commit })`. Scale node A on the default path (records a 'scale'), then drag-resize B through the host commit. Neither `recordTransform` nor `forgetTransform` runs, so "repeat transform" replays A's old scale instead of B's resize (or nothing). The scene path forgets when what landed is not repeatable; the host path should record or forget too.
- evidence: read
- severity: low
- size: line
- cause: record/forget only on scene-commit branch
- confidence: likely

## A multi-selection holding a missing id is resized as a lone box in a shared-box path
- where: packages/editing/src/actions/resize/capture.ts:130 (captureBox), packages/editing/src/actions/resize/session.ts:139 (captureResize)
- scenario: selection `[a, stale]` where `stale` is no longer in the scene (`shapeSources` passes a missing id through, so `writeIds` has 2). `captureStarts` yields one leaf, so `captureBox` picks `leafBounds[0]` (the unturned pose box) and `boxExtents` picks the lone extents, but `sharedBox = writeIds.length > 1` is true and `lone` is false. For a rotated `a`, `leafPose` runs `remapRotatedLeaf` from that unturned box as if it were a world AABB, and the handles (on the drawn AABB) don't match the box being remapped, so the node jumps. The count should come from the ids actually captured (`written`), in both places.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/resize/session.ts, packages/editing/src/actions/resize/capture.ts
- size: function
- cause: sharedBox counts writeIds, box counts captured leaves
- confidence: likely

## Files read
packages/editing/src/actions/resize/action.ts
packages/editing/src/actions/resize/aspect.ts
packages/editing/src/actions/resize/behaviors/clampMinSize.ts
packages/editing/src/actions/resize/behaviors/index.ts
packages/editing/src/actions/resize/boxFrame.ts
packages/editing/src/actions/resize/capture.ts
packages/editing/src/actions/resize/commit.ts
packages/editing/src/actions/resize/frame.ts
packages/editing/src/actions/resize/held.ts
packages/editing/src/actions/resize/index.ts
packages/editing/src/actions/resize/minimum.ts
packages/editing/src/actions/resize/replay.ts
packages/editing/src/actions/resize/ruleBounds.ts
packages/editing/src/actions/resize/session.ts

<!-- done: 4 findings, files read: 14 -->
