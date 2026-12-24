## Hard gradient edges disappear on import
- where: packages/lottie/src/read/styles.ts:49 (stopsOf)
- scenario: A linear gradient has red stops at 0 and 0.5 and blue stops at 0.5 and 1. The offset set merges the two middle stops, and stopAt selects the first color there. The blue side fades in instead of starting abruptly at the edge. Duplicate alpha stops lose their discontinuity the same way.
- evidence: read
- severity: medium
- fix: packages/lottie/src/read/styles.ts
- size: function
- cause: deduplication discards coincident stops
- confidence: sure

## Trim edges can cross between keys without being reordered
- where: packages/lottie/src/read/shapes.ts:81 (ordered)
- scenario: Start animates from 0 to 80% with a strong ease-out and end animates from 20 to 100% with a strong ease-in over the same frames. Start is lower at both keys but higher in the middle. The early return forwards the original edges, so the stroke becomes empty where Lottie draws the span between the swapped edges.
- evidence: read
- severity: medium
- fix: packages/lottie/src/read/shapes.ts
- size: function
- cause: crossing detection only samples key times
- confidence: sure

## Animated stroke width stops at the first subgroup painted by a shared stroke
- where: packages/lottie/src/read/shapes.ts:135 (leafOf)
- scenario: An enclosing stroke with width keyframes from 2 to 8 paints paths in two sibling groups. Both groups start at width 2, but only the leaf that gets the style id changes to 8. The shared Lottie stroke changes width on both groups.
- evidence: read
- severity: medium
- fix: packages/lottie/src/read/styles.ts
- size: function
- cause: width track only targets the first leaf
- confidence: sure

## Whole-turn trim offsets erase a stroke
- where: packages/lottie/src/read/shapes.ts:111 (trimFor)
- scenario: A stroke trimmed from 10 to 60 percent has an offset of 360 degrees, equivalent to zero. The importer shifts both edges beyond 1 and cuts the line away. Normalizing the offset fixes this case without requiring support for trims that span the seam.
- evidence: read
- severity: medium
- fix: packages/lottie/src/read/shapes.ts
- size: line
- cause: offset converted to turns without modulo
- confidence: sure

## A simultaneous trim starts over in each subgroup
- where: packages/lottie/src/read/shapes.ts:145 (leafOf)
- scenario: Two sibling groups each contain a same-length line. A shared enclosing stroke and mode-2 trim reach both. At 0 to 50 percent Lottie spends the trim on one whole line. Import applies a fresh 0 to 50 percent trim to each group, showing half of both without a warning.
- evidence: read
- severity: medium
- fix: packages/lottie/src/read/shapes.ts
- size: design
- cause: trim grouping stops at SVG leaf boundaries
- confidence: sure

## An inherited gradient moves with each child group
- where: packages/lottie/src/read/shapes.ts:148 (leafOf)
- scenario: An enclosing fill defines a gradient from x=0 to x=200 over two adjacent rectangles in child groups, the second translated by 100. The endpoints belong to the enclosing group's coordinates. Import inserts the same gradient into each child without rebasing it, so the second rectangle restarts the gradient at x=100.
- evidence: read
- severity: medium
- fix: packages/lottie/src/read/styles.ts, packages/lottie/src/read/shapes.ts
- size: design
- cause: inherited paint loses its coordinate frame
- confidence: likely

## The writer silently drops trim tracks when a stroke is skipped
- where: packages/lottie/src/write.ts:226 (layerOf)
- scenario: A filled path with a gradient stroke has a trim.end track. The writer warns that the gradient stroke is skipped, but it consumes the trim track without reporting its loss because node.stroke exists even though strokeOf returned null. The writer promises a warning for each track it cannot carry.
- evidence: read
- severity: low
- fix: packages/lottie/src/write.ts
- size: line
- cause: warning tests source stroke instead of exported stroke
- confidence: sure

## Round-capped SVG dots disappear during export
- where: packages/lottie/src/shape.ts:10 (lottieShapesOf)
- scenario: An SVG path with d="M 10 10 L 10 10", a solid stroke, and a round cap draws a dot. The contour reader drops the zero-length segment with its default options, so the writer emits a stroke without any shape and the dot disappears. The writer should preserve the dot or report the loss.
- evidence: read
- severity: medium
- fix: packages/lottie/src/write.ts
- size: function
- cause: contour conversion drops zero-length subpaths
- confidence: sure

## Files read

packages/lottie/src/read/shapes.ts
packages/lottie/src/read/styles.ts
packages/lottie/src/read/transform.ts
packages/lottie/src/read/vocabulary.ts
packages/lottie/src/shape.ts
packages/lottie/src/types.ts
packages/lottie/src/write.ts
packages/lottie/src/writeCoverage.ts

<!-- done: 8 findings, files read: 8 -->
