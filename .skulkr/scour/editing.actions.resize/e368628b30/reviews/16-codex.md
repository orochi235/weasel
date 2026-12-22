## Nested frame resize uses the preceding preview to keep contents in place
- where: packages/editing/src/actions/resize/held.ts:50 (holdInPlace)
- scenario: Select an outer frame and an inner frame inside it in a scene with composed poses. Leave the inner frame's child unselected. Drag a selection edge so both frames move or scale. The child's new local pose is calculated by composing the inner frame's current sample with the outer frame's previous preview (or its start pose on the first move). Once both new previews are installed, the child drifts even though its world pose should stay fixed. A third selected frame nested inside the inner frame takes the same faulty path through inWrittenFrames.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/frame.ts, packages/editing/src/actions/resize/commit.ts
- size: design
- cause: parent-frame lookup ignores the new pose map
- confidence: sure

## Minimum-size retries can commit a value below the minimum
- where: packages/editing/src/actions/resize/frame.ts:153 (posesInBox)
- scenario: Use the nearest-size unit-grid rule in resize.quantize.test.ts with a 20-unit-wide box whose minimum width is 10.1. Drag the right edge inward past the minimum. The initial request clamps to 10.1 and rounds to 10. Each of the three retries adds 0.1, so even the final request of 10.4 rounds to 10. The box should stop at width 11, the first legal grid step.
- evidence: read
- severity: medium
- size: function
- cause: capped retries advance by the shortfall rather than the grid step
- confidence: sure

## Output rounding moves the fixed corner of a rotated box
- where: packages/editing/src/actions/resize/frame.ts:169 (quantizedInBox)
- scenario: On the nearest-size unit grid, resize a root-level 10-by-10 box rotated 90 degrees from its bottom-right local handle. Move 0.6 along its local width axis. The raw pose pins the opposite corner at width 10.6. The grid rounds the width to 11 and keeps stored x and y for the min/min anchor. Since rotation is about the new center, the opposite corner moves by (0.2, -0.2) in world coordinates. The fixed corner should stay at the press-time position.
- evidence: read
- severity: medium
- size: function
- cause: world pin is applied before stored-size quantization
- confidence: sure

## Multi-selection grid rounding can violate a member's minimum
- where: packages/editing/src/actions/resize/frame.ts:154 (posesInBox)
- scenario: On the nearest-size unit grid select two root boxes spanning x=0–20 and x=100–121. Give the first a minimum width of 10.4. Shrink from the right until the selection floor applies. The floor sets scale 0.52 and the requested selection width to 62.92. The first member rounds from 10.4 to 10 and the second from 10.92 to 11 at x=52. The resulting union is 63 units wide, so the shortfall test accepts it even though the first member is below its own minimum.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/minimum.ts, packages/editing/src/actions/resize/landed.ts
- size: design
- cause: post-grid check measures the union rather than individual minimums
- confidence: sure

## A flat box reopened by a drag cannot be reopened by Transform Again
- where: packages/editing/src/actions/resize/replay.ts:21 (unitsOfBox)
- scenario: Drag the right edge of a zero-width rectangle out to width 20. The lone-target resize path explicitly reopens it. Select a second zero-width rectangle and invoke Transform Again. The stored scale has x=0 and width=1 because the source width was zero, so replay still asks for zero width. The successful opening needs a representation that can replay on another flat box.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/resize/action.ts, packages/core/src/interactions/actions/transform-again/memory.ts
- size: design
- cause: relative scale cannot encode an absolute opening from zero
- confidence: sure

## Quantized shared resize reads nested members through stale parent poses
- where: packages/editing/src/actions/resize/landed.ts:73 (worldOfStored)
- scenario: Select a containing frame and a member stored in that frame, with the member extending beyond the frame and the output grid rounding one of the two resized poses. The member's preview is local to the new frame, but the landed-box read composes it with the currently displayed frame from the preceding move. The reported union and the scale saved for Transform Again can therefore depend on the preceding pointer sample even when the final displayed poses match.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/frame.ts
- size: function
- cause: landing fold omits the current quantized pose map
- confidence: sure

## Grid landing replaces a derived owner's resize box with its sources' union
- where: packages/editing/src/actions/resize/landed.ts:44 (landedBox)
- scenario: Resize a selected derived path effect whose visible width is 20 and whose sole source spans 10 units inside it. Drag to 25.2 on the nearest-size unit grid. The source scales to 12.6 and rounds to 13. The recorded resize compares the 13-unit source union to the 20-unit starting effect box and records a shrink to 65%, even though the source grew by 30%. The grid landing should be measured in the same box as the drag started from.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/session.ts, packages/editing/src/actions/resize/frame.ts
- size: design
- cause: capture and landing measure different nodes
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

<!-- done: 7 findings, files read: 14 -->
