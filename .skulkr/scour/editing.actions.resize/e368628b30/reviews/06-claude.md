# Findings: editing.actions.resize

## Shift (aspect lock) is lost whenever a `resizePolicy` constraint such as `clampMinSize` clamps the box
- where: packages/editing/src/actions/resize/frame.ts:188 (nextFrame)
- scenario: a policy with `clampMinSize({ minWidth: 50, minHeight: 50 })` and a 200×100 rect. Shift and drag the bottom-right corner inward until the height would drop below 50. `edgeAspect`/`aspectPointer` put the box on the diagonal *before* `constrain` runs. `clampToMinSize` then pushes only the height back to 50 and leaves the width at the diagonal's value (e.g. 80×50, not 100×50). `posesInBox(..., { aspect: true })` restores the aspect only against `place.minimum` (the nodes' `data.minSize`). With none set, `minimum` is null, so the non-proportional box commits under Shift. The constraint should be applied in a way that keeps the aspect, or the aspect clamp should run after the constraints too.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/frame.ts, packages/editing/src/actions/resize/behaviors/clampMinSize.ts
- size: function
- cause: aspect enforced before constraints, re-enforced only for data minimums
- confidence: likely

## Shift edge drag un-flips the free axis of a box stored flipped
- where: packages/editing/src/actions/resize/aspect.ts:12 (edgeAspect)
- scenario: a rect stored mirrored (width −100 at x 200, which a resize past the opposite edge leaves when no geometry projection is present; `clampToMinSize` documents "a box stored flipped stays flipped"). Shift-drag its bottom edge. `width = Math.abs(b.height * ratio)` comes back positive, and `x` is recentered on the origin's center, so on the first move the box covers the same span but with a positive width: the content mirrors back horizontally. The free axis should keep `origin.width`'s sign, and the same holds for `height` in the other branch. `clampToMinSizeKeepingAspect` then keeps the sign of the asked extent, so it carries the un-flip through to commit.
- evidence: read
- severity: medium
- size: line
- cause: Math.abs drops origin's sign on the free axis
- confidence: likely

## A resize committed through `opts.commit` leaves the previous Transform Again record in place
- where: packages/editing/src/actions/resize/action.ts:62 (createResizeAction onEnd)
- scenario: the user rotates a node (recorded), then does a resize on a canvas whose resize action was built with `createResizeAction({ commit })`. The host stores the new poses, but neither `recordTransform` nor `forgetTransform` runs on that path. Cmd+D then repeats the earlier rotate instead of the resize just made. Under the 2026-11-20 ruling, a resize that commits something no box repeats forgets the record. This path should at least `forgetTransform` (or record the box) when `committed` is true.
- evidence: read
- severity: low
- size: line
- cause: custom-commit branch skips transform memory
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

<!-- done: 3 findings, files read: 14 -->
