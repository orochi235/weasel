# Findings: editing.actions.resize

## A `clampMinSize` policy constraint breaks the Shift aspect lock
- where: packages/editing/src/actions/resize/behaviors/clampMinSize.ts:86 (clampMinSize.onMove)
- scenario: `resizePolicy` constraints `[clampMinSize({ minWidth: 40, minHeight: 0 })]`, a node with no `data.minSize`, 100×50 box, Shift-drag a corner inward until the width would go to 20. `nextFrame` hands the constraint the aspect-shaped box. `onMove` always calls `clampToMinSize`, which clamps width to 40 and leaves height at 10. `posesInBox(..., { aspect: true })` then does nothing, because `place.minimum` is null. The box commits at 40×10 when the 2:1 aspect should have held (40×20). The session's own minimum path has `clampToMinSizeKeepingAspect` for exactly this case. The constraint never picks it, although `ctx.modifiers` and `snapMods` say Shift is held.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/behaviors/clampMinSize.ts, packages/editing/src/actions/resize/frame.ts
- size: function
- cause: constraint ignores the aspect lock
- confidence: sure

## A selected frame plus a selected descendant gets the descendant transformed twice
- where: packages/editing/src/actions/resize/frame.ts:98 (storedPose), packages/editing/src/actions/resize/held.ts:28 (captureHeld)
- scenario: The user multi-selects a frame-defining node (one with its own pose, not derived) and a child stored inside it, then drags a resize handle. `shapeSources` keeps both ids, so both go into `writeIds`, and `captureHeld` skips the child because it is in `writing`. The child's world pose is remapped inside the shared box. `storedPose` then stores it through `poseFrame.local`, which reads the parent's current (pre-resize) world and not the parent's previewed pose. On commit the parent's new pose also carries the child, so the child is scaled and shifted twice. What should happen: the child lands where the box remap puts it in world. Either store it against the parent's previewed pose, or drop descendants of written ids.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/frame.ts, packages/editing/src/actions/resize/held.ts
- size: function
- cause: local pose taken against stale parent world
- confidence: likely

## The group path measures its box from unturned leaf boxes, a multi-selection from drawn AABBs
- where: packages/editing/src/actions/resize/capture.ts:132 (captureBox)
- scenario: A group (expanded by the policy, so `isGroupPath`) holds a leaf rotated 45°. `bounds = unionBounds(leafBounds)` is built from `g.getBounds(world)`, the unturned pose boxes, which do not cover the turned leaf as it draws. The same leaves selected as a multi-selection get `unionAabb(drawnBounds)`. `leafPose` sends both paths through `remapRotatedLeaf` with `src = box.bounds`, which treats `src`/`dst` as world-frame. For the group, the box being scaled is smaller than the drawn footprint the handles cover. The dragged corner then fails to track the cursor, and the scale differs from the same drag on the multi-selection. One question ("what box does a shared resize scale?") gets two answers. `boxExtents` (line 112) repeats the unturned union.
- evidence: read
- severity: medium
- size: line
- cause: group path uses leafBounds not drawnBounds
- confidence: likely

## `edgeAspect` unflips a box stored flipped on the free axis
- where: packages/editing/src/actions/resize/aspect.ts:13 (edgeAspect)
- scenario: A bare-AABB node stored with `width: -100` (flipped earlier by a drag past its edge). The user Shift-drags its top edge (`anchor.x === 'free'`). `width = Math.abs(b.height * ratio)` comes out positive, so the preview flips the box back on x, which the user never dragged. `clampToMinSize` and `clampToMinSizeKeepingAspect` both keep `origin`'s sign ("a box stored flipped stays flipped"). `edgeAspect` should carry `Math.sign(origin.width)` (and the same for height).
- evidence: read
- severity: low
- size: line
- cause: sign dropped by Math.abs
- confidence: likely

## `clampToMinSizeKeepingAspect` returns null while an axis is still under its minimum
- where: packages/editing/src/actions/resize/behaviors/clampMinSize.ts:51 (clampToMinSizeKeepingAspect)
- scenario: Shift-drag an edge on a node with `data.minSize` and a policy constraint that rewrites the pose after `edgeAspect`, or any case where the two axes reach `posesInBox` at different scales. `scale` is the larger-magnitude driven ratio only. When `next === scale` the function returns null, so a free axis whose extent sits below `min` is never grown and never brought back to `next * from`. `least` already accounts for every axis's minimum, so the early return should compare the actual extents against `next`, not just `scale`.
- evidence: read
- severity: low
- size: line
- cause: early return checks one axis only
- confidence: likely

## A selection holding a missing id takes the shared path with a lone, unturned box
- where: packages/editing/src/actions/resize/session.ts:127 (captureResize), packages/editing/src/actions/resize/capture.ts:130 (captureBox)
- scenario: The selection is `[a, b]` with `b` already deleted (a stale selection during a remote or undo change). `captureStarts` skips `b`, so `leafBounds.length === 1` and `bounds = leafBounds[0]`, which is `a`'s unturned pose box. But `sharedBox = writeIds.length > 1` (the unfiltered list) is true. If `a` is rotated, `remapRotatedLeaf` treats its unturned box as a world AABB and `pinFixedCorner` is skipped, so `a` resizes off the handle. `sharedBox` and `lone` should read `written`/`startPoses.size`, not `writeIds`.
- evidence: read
- severity: low
- size: line
- cause: writeIds used where the filtered list is meant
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

<!-- done: 6 findings, files read: 14 -->
