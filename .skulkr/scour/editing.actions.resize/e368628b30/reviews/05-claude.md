## Resizing a selection of a frame plus one of its children leaves the selected child unscaled, held where it draws
- where: packages/editing/src/actions/resize/session.ts:122 (captureResize)
- scenario: select frame `a` and its child `b` (stored in `a`'s frame), drag a resize handle. `captureTargets` → `shapeSources` → `uncarried` drops `b` because writing `a` "carries" it, so `writeIds = [a]`. `captureHeld(scene, [a])` then finds `b` stored in `a`'s frame and not written, and `holdInPlace` re-expresses it so it stays where it drew. Unlike a move, a resize does not carry it, so a node the user selected does not scale with the box. The box is also `a`'s own rotated box (`lone` is true, `sharedBox` false) rather than the union the multi-selection's handles sit on, so for a turned `a` the handles and the resized box disagree. Expected: every selected node is resized inside the selection's box, and only unselected contents are held.
- evidence: read (shapeSources/uncarried in packages/core/src/interactions/actions/selectionSubtree.ts:69, heldInFrame in packages/core/src/core/scene/carryDescendants.ts:66)
- severity: medium
- fix: packages/editing/src/actions/resize/session.ts, packages/editing/src/actions/resize/capture.ts, packages/editing/src/actions/resize/held.ts
- size: function
- cause: the move's uncarried rule reused for a resize, which holds contents instead of carrying them
- confidence: likely

## A multi-selection with an id missing from the scene takes the shared-box path over one leaf's unturned pose box
- where: packages/editing/src/actions/resize/capture.ts:130 (captureBox)
- scenario: the selection holds `[a, ghost]`, where `ghost` is no longer in the scene. `shapeSources` keeps a missing id (deps `[]` → `out.add`), so `writeIds = [a, ghost]`. `captureStarts` skips `ghost`, so `leafBounds.length === 1` and `bounds = leafBounds[0]`, which is `a`'s unturned pose box. Meanwhile `lone` is false (`writeIds.length === 2`), so rotation is 0, `sharedBox` is true, and `leafPose` runs `remapRotatedLeaf` treating that unturned box as a world AABB. A turned `a` resizes against the wrong box. `boxExtents` and `boxMinimum` make the same mismatched choice. Expected: decide lone vs shared from the ids that were captured, not from `writeIds`.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/resize/session.ts
- size: line
- cause: lone/shared decided from writeIds, box chosen from captured starts
- confidence: likely

## A drag committed through the `commit` option leaves the previous recorded transform in place
- where: packages/editing/src/actions/resize/action.ts:65 (createResizeAction onEnd)
- scenario: a host passes `commit`. The user scales A by 2×, then resizes B through the host commit, then runs "repeat transform". The box path calls `recordTransform` and the constraint path calls `forgetTransform`, but the `commit` branch does neither, so the repeat replays A's older 2× scale on whatever is selected. Expected: record this resize, or forget the old one, as the other branches do.
- evidence: read
- severity: low
- size: line
- cause: recordTransform/forgetTransform only on the scene-commit branch
- confidence: likely

## A node's `data.minSize` is enforced against its world-size box, so under a scaled parent frame the floor is off by the frame's scale
- where: packages/editing/src/actions/resize/minimum.ts:20 (boxMinimum)
- scenario: a node with `minSize { width: 20 }` is stored in a frame scaled by 2. `box.bounds` and `leafBounds` come from `g.getBounds(world)`, so they are in world units, but `minSizeOf(data)` is in the node's own stored units. On the lone path the box stops at 20 world units, which is 10 stored. On the shared path the ratio `min.width / |leaf.width|` mixes the same two units. Expected: map the minimum into the frame the box is measured in, or measure the box in stored units.
- evidence: read
- severity: low
- size: function
- cause: stored-unit minimum compared to world-unit box
- confidence: likely

## A Shift edge drag on a box stored flipped un-mirrors its free axis
- where: packages/editing/src/actions/resize/aspect.ts:12 (edgeAspect)
- scenario: a box whose pose has a negative width (stored mirrored, which `clampToMinSize` and `boxMinimum` explicitly support) is dragged by its top edge with Shift held. `edgeAspect` sets `width = Math.abs(b.height * ratio)`, which is positive, so the free x axis comes back unmirrored and the content flips on the first move. Expected: keep the free axis's sign from `origin`, as `clampToMinSizeKeepingAspect` does with `signOf(a.extent)`.
- evidence: read
- severity: low
- size: line
- cause: Math.abs drops origin's sign on the free axis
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

<!-- done: 5 findings, files read: 14 -->
