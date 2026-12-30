## A distant path coordinate hides visible overlap between translucent stroke segments

- where: packages/renderer/src/draw/coversTwice.ts:14 (coversTwice)
- scenario: Draw one half-opacity, width-8 stroke on `M 16000 0 L 16100 0 M 16000 7.98828125 L 16100 7.98828125`. These coordinates stay below the path builder's rebasing threshold. Pan to the path and zoom to 128 device pixels per path unit. The two subpaths share a 1.5-device-pixel strip. The absolute x coordinate makes `reach` about 0.0154 path units, so the bounding-box sweep rejects the 0.01172-unit overlap on y before testing the triangles. The small ribbon draws directly and blends twice in the strip, which reaches 75% opacity instead of 50%.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: global absolute-coordinate tolerance applied to overlap on both axes
- confidence: sure

## The start cap of a trimmed vertex-colored stroke loses to a later segment

- where: packages/renderer/src/draw/clippedTrim.ts:170 (markAndCoverColored)
- scenario: Draw a width-8 round-capped stroke on `M 10 50 L 100 50 L 100 0 L 18 0 L 18 100`, followed by a long zigzag tail to put its ribbon over the batch limit. Make the first segment red and the vertical segment at x=18 blue, and set the trim start 10 units along the path. Near (18.5, 50.5) the red start cap and the blue segment both cover the pixel. The blue body consumes the stencil mark in `drawRanges` before the red cut-end mesh is painted. The pixel should be red under the clipped ribbon's earlier-segment precedence.
- evidence: read
- severity: medium
- fix: packages/stroke/src/trim/clipWindow.ts
- size: design
- cause: cut-end geometry is painted after every body range regardless of path order
- confidence: sure

## Files read

packages/renderer/src/draw/alignedRibbon.ts
packages/renderer/src/draw/batch.ts
packages/renderer/src/draw/batchMatrices.ts
packages/renderer/src/draw/batchRun.ts
packages/renderer/src/draw/clip.ts
packages/renderer/src/draw/clippedTrim.ts
packages/renderer/src/draw/closedBitmap.ts
packages/renderer/src/draw/colorGlyphs.ts
packages/renderer/src/draw/coversTwice.ts

<!-- done: 2 findings, files read: 9 -->
