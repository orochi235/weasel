## Nested written frames rebase children against their grandparents’ press-time poses
- where: packages/editing/src/actions/resize/held.ts:50 (holdInPlace)
- scenario: Select an outer frame, its inner frame and a shape inside the inner frame, then resize the selection. The inner frame is rebased into the outer frame's new pose first. The shape is then rebased using that new inner local pose composed with the old outer pose, so rendering it under the new outer pose shifts it away from its intended world position. The same calculation affects an unselected child held inside the selected inner frame.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/frame.ts
- size: function
- cause: press-time ancestor composition during rebasing
- confidence: sure

## Output-grid rounding can leave the final size below the hard minimum
- where: packages/editing/src/actions/resize/frame.ts:153 (posesInBox)
- scenario: With the repository's nearest-pitch width rule on a unit grid, drag a 20-unit-wide box with a minimum width of 10.1 down past the minimum. The first clamp asks for 10.1 and the grid lands at 10. Each retry adds 0.1 to the previous request, ending at 10.4 after three retries. The preview and committed width are 10 even though 11 is available and meets the minimum.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/landed.ts
- size: function
- cause: bounded retries add the minimum shortfall without crossing the rounding threshold
- confidence: sure

## Grid retries ignore the minimum on the free axis of a Shift edge drag
- where: packages/editing/src/actions/resize/landed.ts:17 (pastShortfall)
- scenario: On a unit grid, Shift-drag the right edge of a 20 by 20 box with minSize {width: 0, height: 10.4} down to a small size. The aspect clamp asks for 10.4 by 10.4 and rounding lands both at 10. The retry sees a free y axis and a zero x minimum and stops, committing a height under the minimum that the aspect clamp enforced.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/frame.ts
- size: function
- cause: grid shortfall check ignores the axis driven indirectly by aspect locking
- confidence: sure

## Rounding a rotated resize moves the pinned corner
- where: packages/editing/src/actions/resize/frame.ts:170 (quantizedInBox)
- scenario: Resize a square rotated 90 degrees from its local right edge, asking for a width of 10.4 on a unit size grid. The raw preview pins the opposite edge in world. The quantizer then changes the width to 10 and holds the local x coordinate. Since the rotation is about the new center, the midpoint of the opposite edge moves in world. The preview and commit should preserve that midpoint.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/landed.ts
- size: function
- cause: corner pin applied before the size changes on the grid
- confidence: sure

## Landed bounds for quantized nested selections use the wrong parent frame
- where: packages/editing/src/actions/resize/landed.ts:73 (worldOfStored)
- scenario: Select a translated frame and one of its children, then drag the shared box's left edge so the frame moves and a leaf's width rounds on the output grid. The child's stored preview is relative to the resized frame, but landedBox composes it with the frame from the scene, which is still at press on the first sample. A child determining a union edge gives constraints and Transform Again a box that differs from the preview and commit.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/frame.ts
- size: function
- cause: landed union reads scene parents instead of the candidate batch's parents
- confidence: sure

## A successful custom resize commit skips both constraint cleanup callbacks
- where: packages/editing/src/actions/resize/action.ts:73 (createResizeAction)
- scenario: Use createResizeAction with a host commit callback and a resize constraint whose onStart installs a temporary guide and whose onEnd and onCancel remove it. Release after resizing. The host commits the poses and onSettled runs, but neither of the callbacks in the behavior lifecycle that remove the guide runs. The custom path can skip asking onEnd for ops while still giving the behavior a cleanup notification.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: custom release bypasses both terminal behavior paths
- confidence: sure

## Transform Again cannot repeat reopening a flat box
- where: packages/editing/src/actions/resize/replay.ts:23 (unitsOfBox)
- scenario: Drag the right handle of a zero-width rectangle to reopen it to width 30. The resize supports this through fromBounds, but records x=0 and width=1 in relative units. Select another zero-width rectangle and invoke Transform Again. Its width stays zero because boxInUnits multiplies by the target's zero width. The reopening operation is lost when recorded.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/action.ts
- size: design
- cause: proportional representation cannot encode growth from a zero extent
- confidence: sure

## Reopening a flat skewed rectangle discards its affine frame
- where: packages/editing/src/actions/resize/frame.ts:84 (leafPose)
- scenario: Collapse a skewed rectangle's width to zero and release, then use its width handle to reopen it. The regular rectangle descriptor preserves transform during remapBounds, so the collapsed pose still carries its skew. Reopening switches to fromBounds, which creates a bare rectangle, and restores only rotation. The preview and commit lose the skew, even though pinFixedCorner still computes its correction from the original skewed frame.
- evidence: read
- severity: medium
- fix: packages/core/src/core/geometry/poseDescriptor.ts
- size: function
- cause: degenerate-size reconstruction restores rotation alone
- confidence: sure

## A stretched shared box can stop short of a member’s minimum while its union passes
- where: packages/editing/src/actions/resize/frame.ts:154 (posesInBox)
- scenario: On a unit width grid, select a 10-wide rectangle with minimum width 5.1 at x=0 and a 100-wide rectangle at x=100. Shrink the 200-wide box with its left edge fixed to the width floor of 102. The first leaf rounds from 5.1 to 5, while the second lands at x=51 with width 51. The union meets its floor exactly, so the retry stops and the first leaf commits below its own minimum.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/landed.ts, packages/editing/src/actions/resize/minimum.ts
- size: design
- cause: union width is used as a proxy for quantized member widths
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

<!-- done: 9 findings, files read: 14 -->
