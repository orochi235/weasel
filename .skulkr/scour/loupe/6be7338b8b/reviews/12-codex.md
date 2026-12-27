## Clipboard promise rejection bypasses copy failure feedback
- where: packages/loupe/src/actions.ts:122 (createLoupeCopyAction)
- scenario: A consumer gives `write` as an async wrapper around `navigator.clipboard.writeText(hex)` that returns true after the await. Denying clipboard access rejects the promise, skips `refused(hex)`, and leaves an unhandled rejection instead of showing the color for manual copying.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fulfillment-only promise handler
- confidence: sure

## The pick path samples through the invisible corners of a round lens
- where: packages/loupe/src/model.ts:281 (createLoupeModel.pick)
- scenario: An offset circular lens has a 100×100 bounding box and reports its actual circular shape through `covers`. Clicking one pixel inside the top-left corner of the bounding box can pick the magnified artwork and invoke `onPick` even though the lens shows nothing there. At the same point `sourceAt` correctly returns the underlying surface point.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pick uses a bounding box in place of the lens hit test
- confidence: sure

## Switching to Glass leaves the readout at the old aim
- where: packages/loupe/src/model.ts:261 (createLoupeModel.setAimMode)
- scenario: A surface has an offset lens whose center is over a different color from the last sampled cursor position. Switching from Follow to Glass moves `aim` to that center, but leaves `color` unchanged and sends no color notification. Adding a frame subscription does not help because the switch never queues a sample for the next frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mode switch redraws without scheduling a color sample
- confidence: sure

## A color callback can cause the next deferred aim sample to be lost
- where: packages/loupe/src/model.ts:210 (createLoupeModel settle)
- scenario: On a frame-sampled surface, a consumer responds to the first color notification by restoring a different saved pin with `holdPin`. The nested call marks that pin as needing a sample. When the first frame handler returns from the callback it clears the flag, so the second pin has the first pin's color even after the next frame lands.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pending sample cleared after the consumer callback
- confidence: sure

## Rounded alpha can discard a layer that changes the returned color
- where: packages/loupe/src/sampler.ts:43 (compositeOver, createSampler)
- scenario: Composite white below a red channel of 12 and then black, with each of the two upper pixels having alpha 244. After those two layers, alpha rounds to 255, but the accumulated red rounds to 0. The white layer still contributes enough to round red to 1. Both compositing paths stop before reading it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: early termination checks rounded alpha alone
- confidence: sure

## A leader can appear between a square and a circle that already overlap
- where: packages/loupe/src/reticle.ts:82 (leaderBetween)
- scenario: A 100×100 square centered at (0, 0) and a radius-10 circle centered at (48, 58) overlap near (48, 49). The center-line gap is positive and the circle is too far from the square's inscribed circle to overlap it, so a leader is returned where the overlap contract calls for null.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mixed-shape overlap substitutes an ellipse for the square
- confidence: sure

## A clean capture can remain unreadable after the original canvas is reset
- where: packages/loupe/src/canvasSource.ts:216 (createCanvasSource.capture)
- scenario: Capture a 2D canvas containing a cross-origin image while a lens holds the source. Reset the original canvas by assigning its current width, render clean artwork, then capture again at the same dimensions before anyone calls `pixel`. The snapshot retains the old origin taint, so a pick on the new artwork returns null. For a canvas drawn on demand, further picks stay null until another capture.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: snapshot origin taint is tracked only after a pixel read fails
- confidence: sure

## The combined pick action reads dropping from the wrong object
- where: packages/loupe/src/actions.ts:237 (createLoupeActions)
- scenario: A typed class implements `LoupeInputApi` with a `dropping()` method that reads an instance field. The combined action copies that method onto a different object, so it reads the wrong receiver and declines clicks even when the eyedropper is on. It also keeps calling the initial method if the input replaces it, despite the live-member contract.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: method captured instead of delegated through the input
- confidence: sure

## Files read

packages/loupe/src/actionParamSchema.ts
packages/loupe/src/actions.ts
packages/loupe/src/aim.ts
packages/loupe/src/canvasSource.ts
packages/loupe/src/eyedropper.ts
packages/loupe/src/geometry.ts
packages/loupe/src/imageSize.ts
packages/loupe/src/index.ts
packages/loupe/src/model.ts
packages/loupe/src/pbt.fixture.ts
packages/loupe/src/reticle.ts
packages/loupe/src/sampler.ts
packages/loupe/src/zoomStops.ts

<!-- done: 8 findings, files read: 13 -->
