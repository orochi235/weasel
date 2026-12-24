## Nested written frames rebase their contents through the previous frame
- where: packages/editing/src/actions/resize/held.ts:50 (holdInPlace)
- scenario: Select an outer container and a nested inner container, leaving the inner container's child unselected. Resize the selection so the outer frame changes. The child's new local pose uses the inner container's new local pose composed with the old or previous preview of its parent. Once the current preview installs both new container poses, the child moves away from its original world pose. The same stale ancestor affects a written grandchild passed through inWrittenFrames.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/frame.ts, packages/editing/src/actions/resize/commit.ts
- size: function
- cause: scene-backed parent lookup ignores the current preview map
- confidence: sure

## Reopening a flat shape records a repeat that drops the reopened dimension
- where: packages/editing/src/actions/resize/action.ts:84 (createResizeAction)
- scenario: Collapse a rectangle to zero width, then use a handle to reopen it to 30 units. The resize commits, but unitsOfBox records width 1 and x 0 for that axis. Repeat on another flat rectangle and it remains flat. The action should preserve enough information to replay the reopening or clear the repeat when it cannot represent the edit.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/replay.ts
- size: line
- cause: zero-source-axis resize encoded as identity
- confidence: sure

## Minimum-size recovery can finish below the minimum on an ordinary output grid
- where: packages/editing/src/actions/resize/frame.ts:153 (posesInBox)
- scenario: Use the nearest-size grid rule from resize.quantize.test.ts at pitch 1, set a node's minimum width to 10.1, and shrink it below the floor. The first legal request is 10.1. Each of the three retries adds only the 0.1 shortfall, so 10.2, 10.3, and 10.4 all round back to 10. The gesture previews and commits 10 even though 11 is an available grid size that meets the floor.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/landed.ts
- size: function
- cause: bounded linear retries can stop before the next rounding threshold
- confidence: sure

## A stroked corner drag loses its locked aspect after crossing the anchor
- where: packages/editing/src/actions/resize/frame.ts:262 (nextFrame)
- scenario: Shift-drag a lower-right corner of a 100×50 rectangle with centered 10-unit stroke along its visible 110×60 diagonal by (-165,-90), with no snap targets or minimum. The visible signed size should be -55×-30. movedEdges gives -65×-40 in pose coordinates. acrossAnchor subtracts 10 from each magnitude and outsetBox immediately adds it back, leaving the visible size -65×-40. The corner has already been projected onto the correct diagonal, but the visible box falls off it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flip correction uses the pose-relative delta as the signed ink extent
- confidence: sure

## The reported quantized selection box uses the wrong parent frame for selected children
- where: packages/editing/src/actions/resize/landed.ts:73 (worldOfStored)
- scenario: On the nearest-size grid, select a container and a child reaching beyond the container, then drag their left edge so the container origin moves. The child's quantized pose is expressed under the new container pose, but landedBox folds it through the previous container pose. The final selection bounds given to constraints and recorded for Transform Again can differ from the preview and commit.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/frame.ts
- size: function
- cause: landed readback composes stored poses against the scene instead of the quantized result
- confidence: sure

## Normalizing a flipped container at commit moves its selected child
- where: packages/editing/src/actions/resize/commit.ts:67 (resizeOps)
- scenario: Extend the frame-and-selected-child case in resize.contents.test.ts so the left handle crosses the right edge and geometryProjection answers for the frame alone. The child preview is rebased under the signed frame. Commit normalizes the frame and recalculates the locals of held nodes only. The selected child keeps its local pose from the signed frame and jumps when the normalized frame replaces it.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/held.ts
- size: function
- cause: normalization rebases held contents but omits written descendants
- confidence: sure

## A turned member's width floor can block shrinking its height
- where: packages/editing/src/actions/resize/minimum.ts:33 (boxMinimum)
- scenario: In a shared selection, include a 90° rotated 100×50 rectangle with minWidth 100 and minHeight 0. Drag a horizontal edge handle to halve the shared box's width. The member's own width would stay 100 because the gesture scales only its local height. The maximum-ratio rule also makes the shared horizontal minimum 100% of the initial width, blocking the valid resize altogether.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the larger local minimum ratio is imposed on both world axes independent of orientation
- confidence: sure

## Shift-resizing a flat box can erase the minimum on its collapsed axis
- where: packages/editing/src/actions/resize/behaviors/clampMinSize.ts:57 (clampToMinSizeKeepingAspect)
- scenario: Start with a 0×100 box with a 20×10 minimum and Shift-drag its corner to ask for 5×50. onDiagonal leaves flat starts unconstrained. The minimum helper nevertheless computes a scale from the height and, after noticing width 5 is below the floor, sets width to that scale times zero. The resize should reopen to at least 20, as the non-Shift path does.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/frame.ts
- size: function
- cause: zero source extent excluded from the scale calculation but used to reconstruct the output
- confidence: sure

## Replay's dependency type omits the ink inputs used by aspect-locked minimums
- where: packages/editing/src/actions/resize/replay.ts:37 (resizeSelectionOps)
- scenario: A typed caller supplies the declared dependencies as an object literal to replay an aspect-locked resize with a node minimum. It cannot also pass drawnBoxes or boundsIncludeStroke in that literal. Those dependencies are forwarded only when the runtime caller happens to pass its full dependency object. With declared dependencies alone, clampedToMinimum uses the bare-box aspect even when the equivalent drag uses the stroked aspect, giving a different resulting height when the width floor binds.
- evidence: read
- severity: low
- fix:
- size: line
- cause: dependency Pick omits the inputs for drawn bounds
- confidence: sure

## Expansion can mutate the active selection while capturing a resize
- where: packages/editing/src/actions/resize/capture.ts:49 (captureTargets)
- scenario: Supply an expandIds policy that sorts its string[] argument in place before expanding it. The argument is the original selection.get() result cast to mutable, so the policy can reorder the selection itself without a selection update. A frozen selection would throw instead. Expansion should be free to modify its declared mutable input without mutating selection state.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: readonly selection cast to mutable and passed to consumer code
- confidence: sure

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
packages/editing/src/actions/resize/landed.ts
packages/editing/src/actions/resize/minimum.ts
packages/editing/src/actions/resize/replay.ts
packages/editing/src/actions/resize/session.ts

<!-- done: 10 findings, files read: 14 -->
