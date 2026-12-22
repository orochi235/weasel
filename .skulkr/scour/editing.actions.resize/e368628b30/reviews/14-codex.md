## Resize stops enforcing locks after the press
- where: packages/editing/src/actions/resize/commit.ts:53 (resizeOps)
- scenario: Begin resizing an unlocked frame or shape, then lock it or a child whose stored pose the resize compensates before release. The lock check in captureResize ran at press only. The commit still builds pose writes for those ids. The resize should refuse the batch once it would rewrite a locked node.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/action.ts
- size: function
- cause: press-only lock validation
- confidence: likely

## A policy can mutate the live selection through its expansion argument
- where: packages/editing/src/actions/resize/capture.ts:49 (captureTargets)
- scenario: An expandIds callback uses splice to replace a selected group with its children in the mutable array it receives. The resize passes the original operands array by cast, so the callback can overwrite the selection snapshot and change the ids used afterward to decide whether the box is derived and what constraints observe. Expansion should act on a copy.
- evidence: read
- severity: medium
- size: line
- cause: mutable alias to the captured operands
- confidence: sure

## Three grid retries can leave a resize below its minimum
- where: packages/editing/src/actions/resize/frame.ts:153 (posesInBox)
- scenario: Use the nearest-pitch size rule from resize.quantize.test.ts with pitch 10, initial width 20 and minimum width 11. Drag the right edge below the minimum. The first quantization maps 11 to 10. The three retries ask for 12, 13 and 14, all of which still map to 10. The preview and commit should reach width 20, the first grid size meeting 11.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/landed.ts
- size: function
- cause: fixed retry count with no grid-step guarantee
- confidence: sure

## Aspect-locked edge resizes can quantize the free axis below its minimum
- where: packages/editing/src/actions/resize/landed.ts:14 (pastShortfall)
- scenario: On the unit size grid, a 20-by-20 box has minimum height 10.4 and no minimum width. Shift-drag its right edge inward. The aspect clamp grows both axes to 10.4, the grid rounds both to 10, and the retry ignores height because its anchor is free. The edge drag should grow both axes to the next step, since Shift is what made it resize height.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/frame.ts
- size: function
- cause: shortfall check ignores the free axis even under aspect lock
- confidence: sure

## Deeply nested selected frames are compensated against an obsolete ancestor pose
- where: packages/editing/src/actions/resize/held.ts:50 (holdInPlace)
- scenario: Select an outer container, its inner container and an item stored inside the inner container in a composing scene. Drag a left edge so the outer container's origin moves. The inner container's local preview is rebased against the outer preview, then the item is rebased using that new inner local pose composed with the outer container's old world pose. The item receives the outer translation again when drawn. All rebasing should use the same frame's previewed ancestors. The same error affects an unselected item held inside the selected inner container.
- evidence: read
- severity: medium
- size: function
- cause: ancestor lookup bypasses pending poses
- confidence: sure

## Grid readback places selected children under the prior parent pose
- where: packages/editing/src/actions/resize/landed.ts:73 (worldOfStored)
- scenario: Resize a selected frame and selected child together on a size grid, with a left-edge drag that moves the frame's origin and quantizes a member. The child's stored preview is relative to the resized frame. Readback composes it under the frame's press pose on the first sample and under the prior override on subsequent samples. When the child supplies a union edge, the reported constraint bounds and recorded repeat box can differ from where the preview draws and depend on whether a preceding sample ran.
- evidence: read
- severity: medium
- size: function
- cause: readback ignores the current quantized parent map
- confidence: sure

## Geometry projection normalizes a resized frame without rebasing its selected children
- where: packages/editing/src/actions/resize/commit.ts:67 (resizeOps)
- scenario: In a composing scene, resize a selected frame and a selected child together across the frame's opposite edge, with a geometry projection that handles the frame. The child's preview was stored against the signed parent pose. Commit normalizes the parent and recomputes locals for held, unselected children only. The selected child commits in a different world position from its preview. It needs to be rebased under the normalized parent too.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/held.ts
- size: function
- cause: normalization correction covers held nodes only
- confidence: sure

## A stroked corner loses its locked aspect when it crosses the opposite corner
- where: packages/editing/src/actions/resize/frame.ts:262 (nextFrame)
- scenario: With centered ink extending 5 units on each side, Shift-drag the bottom-right corner of a 100-by-50 box by (-220, -120), twice the original drawn diagonal backwards. The raw signed pose extents are (-120, -70). Across-anchor compensation yields (-110, -60), whose drawn magnitudes are (120, 70). The locked drawn ratio should still be 110:60. The shift in which ink edge is anchored changes the axes by different proportions after the diagonal was chosen.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/aspect.ts
- size: function
- cause: mirror compensation is applied after diagonal aspect projection
- confidence: sure

## The aspect minimum clamp can reintroduce a below-minimum width on a flat box
- where: packages/editing/src/actions/resize/behaviors/clampMinSize.ts:57 (clampToMinSizeKeepingAspect)
- scenario: Start with a 0-by-20 box with a minimum width of 5 and Shift-drag its bottom-right corner to open it. The diagonal helper leaves the pointer unconstrained because the origin has no area. At a proposed width of 2 and height of 30, the clamp detects the width shortfall but rebuilds width as the driven height's scale times zero. The width should be clamped to 5 using the independent-axis fallback.
- evidence: read
- severity: medium
- size: line
- cause: aspect fallback tests for no driven extent instead of a degenerate aspect
- confidence: sure

## A quarter-turned member's width minimum blocks unrelated horizontal resizing
- where: packages/editing/src/actions/resize/minimum.ts:33 (boxMinimum)
- scenario: Select a 90-degree rotated 100-by-40 rectangle with a local width minimum of 80 and no height minimum, plus a second rectangle. Drag the right edge of the shared box to half width with height unchanged. The turned member's local width stays 100 because it is mapped along world Y. The shared minimum still clamps horizontal scaling to 80%, even though the requested 50% meets every member minimum.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/frame.ts
- size: design
- cause: world-axis box floors approximate local-axis constraints
- confidence: sure

## Transform Again discards the axis a resize reopened
- where: packages/editing/src/actions/resize/replay.ts:21 (unitsOfBox)
- scenario: Drag the right edge of a zero-width, nonzero-height shape until its width is 20. The lone-target path explicitly reopens the shape, but the transform record encodes width as a factor of 1. Transform Again on another flat shape leaves it flat, and on the same now-open shape it can be a no-op. The recorded operation needs to preserve the reopened extent or decline to record a scale it cannot express.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/action.ts
- size: design
- cause: zero source extent loses the absolute size change
- confidence: sure

## Transform Again drops stroke-aware minimum handling
- where: packages/editing/src/actions/resize/replay.ts:43 (resizeSelectionOps)
- scenario: Repeat an aspect-locked shrink on a stroked shape with minimum dimensions and stroke-inclusive bounds enabled. Unlike the drag, replay cannot pass boundsIncludeStroke or drawnBoxes to captureResize. Its aspect minimum uses the bare pose ratio. For a 100-by-50 pose with 5 units of ink on each side and width minimum 50, a shrink that reaches the minimum should land at a height of about 22.73 using the drawn 110:60 ratio. Without the extents it uses the bare ratio and lands at 25.
- evidence: read
- severity: medium
- size: function
- cause: replay dep subset drops the drawn-box inputs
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
packages/editing/src/actions/resize/landed.ts
packages/editing/src/actions/resize/minimum.ts
packages/editing/src/actions/resize/replay.ts
packages/editing/src/actions/resize/session.ts

<!-- done: 12 findings, files read: 14 -->
