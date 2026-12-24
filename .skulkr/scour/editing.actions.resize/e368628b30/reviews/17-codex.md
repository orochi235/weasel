## A flat axis cannot reach its minimum with aspect lock held

- where: packages/editing/src/actions/resize/behaviors/clampMinSize.ts:57 (clampToMinSizeKeepingAspect)
- scenario: Drag the corner of a 100 by 0 box with Shift and a positive height minimum. The diagonal fallback allows independent motion for the flat box. If the requested height is below the minimum, the clamp recomputes it as a scale times the original zero height, collapsing the box instead of opening it to the minimum.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/frame.ts
- size: function
- cause: proportional clamp applied to a degenerate aspect
- confidence: sure

## Transform Again loses the axis a resize reopened

- where: packages/editing/src/actions/resize/replay.ts:21 (unitsOfBox)
- scenario: Reopen a flat rectangle with its handle, then select another flat rectangle and invoke Transform Again. The drag explicitly supports opening a zero extent, but the record encodes that axis as identity, so replay leaves the second rectangle flat.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/action.ts, packages/editing/src/actions/resize/replay.ts
- size: design
- cause: relative-only transform record
- confidence: sure

## Grid rounding can commit a width below the node minimum

- where: packages/editing/src/actions/resize/frame.ts:153 (posesInBox)
- scenario: Use the nearest-size quantize rule in resize.quantize.test.ts with a unit pitch and a minimum width of 10.1. Shrink a width-20 box below its minimum. The initial clamped 10.1 and the three retries at 10.2, 10.3 and 10.4 all round to 10. The resize commits 10 even though 11 is the next valid grid size.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/landed.ts
- size: function
- cause: bounded retries grow by the minimum shortfall instead of reaching the next grid step
- confidence: sure

## Nested held contents shift when both enclosing frames resize

- where: packages/editing/src/actions/resize/held.ts:50 (holdInPlace)
- scenario: Select an outer frame and its inner frame and resize the shared box, leaving a child of the inner frame unselected. The inner frame's preview pose is already relative to the resized outer frame. The child's inverse mapping composes it with the scene's current outer frame, which on the first sample is still at its original pose. The child shifts instead of staying where it drew. Additional samples can use the previous preview as the outer frame, making the result depend on sample order.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/frame.ts, packages/editing/src/actions/resize/commit.ts
- size: function
- cause: nested frame conversion reads live ancestors instead of the current batch
- confidence: sure

## Quantized shared bounds are read through the wrong parent pose

- where: packages/editing/src/actions/resize/landed.ts:73 (worldOfStored)
- scenario: Resize a selected frame together with its selected child on a grid, with the child protruding past the frame. When quantization changes a preview, the box readback composes the child's new local pose with the scene's pre-sample parent instead of the quantized parent preview. The reported union and the scale recorded for Transform Again can differ from the displayed result.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/frame.ts
- size: function
- cause: landed bounds ignore parent previews
- confidence: sure

## Grid retries skip a minimum on the free axis of a Shift resize

- where: packages/editing/src/actions/resize/landed.ts:17 (pastShortfall)
- scenario: Use the nearest-size unit grid from resize.quantize.test.ts on a 100 by 50 rectangle with a height minimum of 10.4 and no width minimum. Shift-drag the right edge inward. Aspect clamping grows the requested box to 20.8 by 10.4, then rounding yields 21 by 10. The shortfall check ignores height because it is free, so the preview and commit stay below 10.4.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/frame.ts
- size: function
- cause: grid correction checks anchored axes only
- confidence: sure

## Expanding a derived target drops sources inside a written frame

- where: packages/editing/src/actions/resize/capture.ts:49 (captureTargets)
- scenario: Resize one derived node whose dependsOn names both a frame and a shape inside the frame, in a composing scene. shapeSources prunes the shape under the assumption that writing the frame carries it. Resize instead compensates the frame's contents to keep them at their original world positions, so the nested source is held in place and the derived shape does not receive the intended transform.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/selectionSubtree.ts
- size: function
- cause: reuse of expansion that assumes descendants move with a written ancestor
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
